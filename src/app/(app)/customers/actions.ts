'use server'

import { revalidatePath } from 'next/cache'
import { requireOnboardedBusiness } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { customerSchema } from '@/lib/validators'
import { STATE_NAME_BY_CODE } from '@/lib/india'
import { zodFieldErrors, type ActionResult } from '@/lib/action-utils'

export async function saveCustomer(
  id: string | null,
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const business = await requireOnboardedBusiness()
  const parsed = customerSchema.safeParse(input)
  if (!parsed.success) {
    return {
      ok: false,
      error: 'Please fix the highlighted fields.',
      fieldErrors: zodFieldErrors(parsed.error),
    }
  }
  const c = parsed.data
  const data = {
    name: c.name,
    email: c.email ?? null,
    phone: c.phone ?? null,
    billingAddressLine1: c.billingAddressLine1 ?? null,
    billingAddressLine2: c.billingAddressLine2 ?? null,
    billingCity: c.billingCity ?? null,
    billingState: c.billingStateCode
      ? (STATE_NAME_BY_CODE[c.billingStateCode] ?? null)
      : null,
    billingStateCode: c.billingStateCode ?? null,
    billingPincode: c.billingPincode ?? null,
    gstin: c.gstin ?? null,
    notes: c.notes ?? null,
  }

  let saved
  if (id) {
    // Ensure the customer belongs to this business
    const owned = await prisma.customer.findFirst({
      where: { id, businessId: business.id },
      select: { id: true },
    })
    if (!owned) return { ok: false, error: 'Customer not found.' }
    saved = await prisma.customer.update({ where: { id }, data })
  } else {
    saved = await prisma.customer.create({
      data: { ...data, businessId: business.id },
    })
  }

  revalidatePath('/customers')
  return { ok: true, data: { id: saved.id } }
}

export async function deleteCustomer(id: string): Promise<ActionResult> {
  const business = await requireOnboardedBusiness()
  const owned = await prisma.customer.findFirst({
    where: { id, businessId: business.id },
    select: { id: true, _count: { select: { invoices: true } } },
  })
  if (!owned) return { ok: false, error: 'Customer not found.' }
  if (owned._count.invoices > 0) {
    return {
      ok: false,
      error: 'Cannot delete a customer that has invoices.',
    }
  }
  await prisma.customer.delete({ where: { id } })
  revalidatePath('/customers')
  return { ok: true }
}
