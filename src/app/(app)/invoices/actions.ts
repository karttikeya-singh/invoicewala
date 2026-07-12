'use server'

import { revalidatePath } from 'next/cache'
import { requireOnboardedBusiness } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { invoiceSchema } from '@/lib/validators'
import { toPaise } from '@/lib/money'
import { computeInvoice, type GstLineInput } from '@/lib/gst'
import { zodFieldErrors, type ActionResult } from '@/lib/action-utils'
import { mailInvoice } from '@/lib/invoice-mailer'

/**
 * Create or update a DRAFT invoice. Totals are ALWAYS recomputed server-side
 * from the line inputs — client-sent amounts are never trusted.
 */
export async function saveInvoice(
  id: string | null,
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const business = await requireOnboardedBusiness()
  const parsed = invoiceSchema.safeParse(input)
  if (!parsed.success) {
    return {
      ok: false,
      error: 'Please fix the highlighted fields.',
      fieldErrors: zodFieldErrors(parsed.error),
    }
  }
  const data = parsed.data

  // Customer must belong to this business
  const customer = await prisma.customer.findFirst({
    where: { id: data.customerId, businessId: business.id },
    select: { id: true },
  })
  if (!customer) return { ok: false, error: 'Customer not found.' }

  const intraState = business.stateCode === data.placeOfSupplyStateCode

  const gstInputs: GstLineInput[] = data.lineItems.map((l) => ({
    quantity: l.quantity,
    unitPrice: toPaise(l.unitPrice),
    discountPct: l.discountPct,
    taxRatePct: l.taxRatePct,
  }))
  const totals = computeInvoice(gstInputs, intraState)

  const lineCreates = data.lineItems.map((l, i) => {
    const r = totals.lines[i]
    return {
      itemId: l.itemId ?? null,
      name: l.name,
      description: l.description ?? null,
      hsnSac: l.hsnSac ?? null,
      quantity: l.quantity,
      unit: l.unit,
      unitPrice: toPaise(l.unitPrice),
      discountPct: l.discountPct,
      taxRatePct: l.taxRatePct,
      lineSubtotal: r.lineSubtotal,
      cgst: r.cgst,
      sgst: r.sgst,
      igst: r.igst,
      lineTotal: r.lineTotal,
    }
  })

  const invoiceData = {
    customerId: data.customerId,
    issueDate: new Date(data.issueDate),
    dueDate: new Date(data.dueDate),
    placeOfSupplyStateCode: data.placeOfSupplyStateCode,
    currency: data.currency,
    notes: data.notes ?? null,
    terms: data.terms ?? null,
    subtotal: totals.subtotal,
    discountTotal: totals.discountTotal,
    cgstTotal: totals.cgstTotal,
    sgstTotal: totals.sgstTotal,
    igstTotal: totals.igstTotal,
    taxTotal: totals.taxTotal,
    grandTotal: totals.grandTotal,
    amountDue: totals.grandTotal,
  }

  let invoiceId = id
  if (id) {
    const existing = await prisma.invoice.findFirst({
      where: { id, businessId: business.id },
      select: { id: true, status: true, amountPaid: true },
    })
    if (!existing) return { ok: false, error: 'Invoice not found.' }
    if (existing.status !== 'DRAFT') {
      return { ok: false, error: 'Only draft invoices can be edited.' }
    }
    await prisma.$transaction([
      prisma.invoiceLineItem.deleteMany({ where: { invoiceId: id } }),
      prisma.invoice.update({
        where: { id },
        data: {
          ...invoiceData,
          lineItems: { create: lineCreates },
        },
      }),
    ])
  } else {
    const created = await prisma.invoice.create({
      data: {
        businessId: business.id,
        status: 'DRAFT',
        ...invoiceData,
        lineItems: { create: lineCreates },
      },
      select: { id: true },
    })
    invoiceId = created.id
  }

  revalidatePath('/invoices')
  return { ok: true, data: { id: invoiceId! } }
}

/**
 * Finalize a draft: atomically assign the next sequential invoice number and
 * mark it as issued (SENT). Email delivery is layered on in Phase 4.
 */
export async function finalizeInvoice(id: string): Promise<ActionResult> {
  const business = await requireOnboardedBusiness()
  const invoice = await prisma.invoice.findFirst({
    where: { id, businessId: business.id },
    select: { id: true, status: true, invoiceNumber: true },
  })
  if (!invoice) return { ok: false, error: 'Invoice not found.' }
  if (invoice.status !== 'DRAFT') {
    return { ok: false, error: 'Invoice is already finalized.' }
  }

  try {
    await prisma.$transaction(async (tx) => {
      const biz = await tx.business.findUniqueOrThrow({
        where: { id: business.id },
        select: { nextInvoiceNumber: true, invoicePrefix: true },
      })
      const number = biz.nextInvoiceNumber
      const invoiceNumber = `${biz.invoicePrefix}${String(number).padStart(4, '0')}`
      await tx.business.update({
        where: { id: business.id },
        data: { nextInvoiceNumber: number + 1 },
      })
      await tx.invoice.update({
        where: { id },
        data: { invoiceNumber, status: 'SENT', sentAt: new Date() },
      })
    })
  } catch (err) {
    console.error('[finalizeInvoice] failed', err)
    return { ok: false, error: 'Could not finalize the invoice.' }
  }

  revalidatePath('/invoices')
  revalidatePath(`/invoices/${id}`)
  return { ok: true }
}

/**
 * Finalize (if still a draft) and email the invoice to the customer with the
 * PDF attached and a link to the public payment page.
 */
export async function sendInvoice(id: string): Promise<ActionResult> {
  const business = await requireOnboardedBusiness()
  const current = await prisma.invoice.findFirst({
    where: { id, businessId: business.id },
    select: { id: true, status: true },
  })
  if (!current) return { ok: false, error: 'Invoice not found.' }
  if (current.status === 'VOID') {
    return { ok: false, error: 'This invoice is void.' }
  }

  if (current.status === 'DRAFT') {
    const fin = await finalizeInvoice(id)
    if (!fin.ok) return fin
  }

  const res = await mailInvoice(business.id, id)
  if (!res.ok) return { ok: false, error: res.error }

  await prisma.invoice.update({
    where: { id },
    data: { sentAt: new Date() },
  })

  revalidatePath('/invoices')
  revalidatePath(`/invoices/${id}`)
  return { ok: true }
}

/** Record an offline payment (cash / bank transfer / UPI) against an invoice. */
export async function recordManualPayment(
  invoiceId: string,
  input: { amount: string | number; method: string; notes?: string },
): Promise<ActionResult> {
  const business = await requireOnboardedBusiness()
  const invoice = await prisma.invoice.findFirst({
    where: { id: invoiceId, businessId: business.id },
    select: { id: true, status: true, grandTotal: true },
  })
  if (!invoice) return { ok: false, error: 'Invoice not found.' }
  if (invoice.status === 'DRAFT' || invoice.status === 'VOID') {
    return { ok: false, error: 'Finalize the invoice before recording payments.' }
  }

  const amount =
    typeof input.amount === 'number'
      ? Math.round(input.amount * 100)
      : Math.round((parseFloat(input.amount) || 0) * 100)
  if (amount <= 0) return { ok: false, error: 'Enter a valid amount.' }

  const allowed = ['CASH', 'BANK_TRANSFER', 'UPI', 'OTHER'] as const
  const method = (allowed as readonly string[]).includes(input.method)
    ? (input.method as (typeof allowed)[number])
    : 'OTHER'

  await prisma.$transaction(async (tx) => {
    await tx.payment.create({
      data: {
        invoiceId,
        amount,
        method,
        status: 'CAPTURED',
        paidAt: new Date(),
        notes: input.notes || null,
      },
    })
    const agg = await tx.payment.aggregate({
      where: { invoiceId, status: 'CAPTURED' },
      _sum: { amount: true },
    })
    const amountPaid = agg._sum.amount ?? 0
    const amountDue = Math.max(0, invoice.grandTotal - amountPaid)
    const fullyPaid = amountDue <= 0
    await tx.invoice.update({
      where: { id: invoiceId },
      data: {
        amountPaid,
        amountDue,
        status: fullyPaid ? 'PAID' : 'PARTIALLY_PAID',
        paidAt: fullyPaid ? new Date() : null,
      },
    })
  })

  revalidatePath(`/invoices/${invoiceId}`)
  revalidatePath('/invoices')
  return { ok: true }
}

export async function deleteInvoice(id: string): Promise<ActionResult> {
  const business = await requireOnboardedBusiness()
  const invoice = await prisma.invoice.findFirst({
    where: { id, businessId: business.id },
    select: { id: true, status: true },
  })
  if (!invoice) return { ok: false, error: 'Invoice not found.' }
  if (invoice.status !== 'DRAFT') {
    return { ok: false, error: 'Only draft invoices can be deleted. Void instead.' }
  }
  await prisma.invoice.delete({ where: { id } })
  revalidatePath('/invoices')
  return { ok: true }
}

/** Void a finalized invoice (keeps the number for the audit trail). */
export async function voidInvoice(id: string): Promise<ActionResult> {
  const business = await requireOnboardedBusiness()
  const invoice = await prisma.invoice.findFirst({
    where: { id, businessId: business.id },
    select: { id: true, status: true },
  })
  if (!invoice) return { ok: false, error: 'Invoice not found.' }
  if (invoice.status === 'DRAFT') {
    return { ok: false, error: 'Delete the draft instead of voiding it.' }
  }
  if (invoice.status === 'PAID') {
    return { ok: false, error: 'Paid invoices cannot be voided.' }
  }
  await prisma.invoice.update({
    where: { id },
    data: { status: 'VOID', amountDue: 0 },
  })
  revalidatePath('/invoices')
  revalidatePath(`/invoices/${id}`)
  return { ok: true }
}

/** Duplicate any invoice into a fresh editable DRAFT. */
export async function duplicateInvoice(
  id: string,
): Promise<ActionResult<{ id: string }>> {
  const business = await requireOnboardedBusiness()
  const source = await prisma.invoice.findFirst({
    where: { id, businessId: business.id },
    include: { lineItems: { orderBy: { createdAt: 'asc' } } },
  })
  if (!source) return { ok: false, error: 'Invoice not found.' }

  const issueDate = new Date()
  const dueDate = new Date()
  dueDate.setDate(dueDate.getDate() + business.defaultPaymentTermsDays)

  const created = await prisma.invoice.create({
    data: {
      businessId: business.id,
      customerId: source.customerId,
      status: 'DRAFT',
      currency: source.currency,
      issueDate,
      dueDate,
      placeOfSupplyStateCode: source.placeOfSupplyStateCode,
      subtotal: source.subtotal,
      discountTotal: source.discountTotal,
      cgstTotal: source.cgstTotal,
      sgstTotal: source.sgstTotal,
      igstTotal: source.igstTotal,
      taxTotal: source.taxTotal,
      grandTotal: source.grandTotal,
      amountDue: source.grandTotal,
      notes: source.notes,
      terms: source.terms,
      lineItems: {
        create: source.lineItems.map((l) => ({
          itemId: l.itemId,
          name: l.name,
          description: l.description,
          hsnSac: l.hsnSac,
          quantity: l.quantity,
          unit: l.unit,
          unitPrice: l.unitPrice,
          discountPct: l.discountPct,
          taxRatePct: l.taxRatePct,
          lineSubtotal: l.lineSubtotal,
          cgst: l.cgst,
          sgst: l.sgst,
          igst: l.igst,
          lineTotal: l.lineTotal,
        })),
      },
    },
    select: { id: true },
  })

  revalidatePath('/invoices')
  return { ok: true, data: { id: created.id } }
}
