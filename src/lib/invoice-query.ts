import { prisma } from '@/lib/prisma'
import type { InvoiceViewData } from '@/components/invoice-view'

/** Fetch a fully-populated invoice by id (business-scoped). */
export function findFullInvoiceById(id: string, businessId: string) {
  return prisma.invoice.findFirst({
    where: { id, businessId },
    include: fullInvoiceInclude,
  })
}

/** Fetch a fully-populated invoice by its public token (no auth). */
export function findFullInvoiceByToken(publicToken: string) {
  return prisma.invoice.findUnique({
    where: { publicToken },
    include: fullInvoiceInclude,
  })
}

export const fullInvoiceInclude = {
  business: { include: { bankAccounts: { orderBy: { isDefault: 'desc' as const } } } },
  customer: true,
  lineItems: { orderBy: { createdAt: 'asc' as const } },
  payments: { orderBy: { paidAt: 'desc' as const } },
}

type FullInvoice = NonNullable<Awaited<ReturnType<typeof findFullInvoiceByToken>>>

/** Map a fully-populated Prisma invoice to the presentational view shape. */
export function toInvoiceViewData(inv: FullInvoice): InvoiceViewData {
  const b = inv.business
  const bank = b.bankAccounts[0] ?? null
  return {
    business: {
      tradingName: b.tradingName,
      legalName: b.legalName,
      gstin: b.gstin,
      pan: b.pan,
      addressLine1: b.addressLine1,
      addressLine2: b.addressLine2,
      city: b.city,
      state: b.state,
      pincode: b.pincode,
      contactEmail: b.contactEmail,
      contactPhone: b.contactPhone,
      logoUrl: b.logoUrl,
    },
    bank: bank
      ? {
          accountHolderName: bank.accountHolderName,
          accountNumber: bank.accountNumber,
          ifsc: bank.ifsc,
          bankName: bank.bankName,
          branch: bank.branch,
          upiVpa: bank.upiVpa,
        }
      : null,
    customer: {
      name: inv.customer.name,
      email: inv.customer.email,
      phone: inv.customer.phone,
      billingAddressLine1: inv.customer.billingAddressLine1,
      billingAddressLine2: inv.customer.billingAddressLine2,
      billingCity: inv.customer.billingCity,
      billingStateCode: inv.customer.billingStateCode,
      billingPincode: inv.customer.billingPincode,
      gstin: inv.customer.gstin,
    },
    invoice: {
      invoiceNumber: inv.invoiceNumber,
      status: inv.status,
      issueDate: inv.issueDate.toISOString(),
      dueDate: inv.dueDate.toISOString(),
      placeOfSupplyStateCode: inv.placeOfSupplyStateCode,
      subtotal: inv.subtotal,
      discountTotal: inv.discountTotal,
      cgstTotal: inv.cgstTotal,
      sgstTotal: inv.sgstTotal,
      igstTotal: inv.igstTotal,
      taxTotal: inv.taxTotal,
      grandTotal: inv.grandTotal,
      amountPaid: inv.amountPaid,
      amountDue: inv.amountDue,
      notes: inv.notes,
      terms: inv.terms,
    },
    lineItems: inv.lineItems.map((l) => ({
      id: l.id,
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
  }
}
