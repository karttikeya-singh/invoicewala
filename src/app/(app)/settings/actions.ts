'use server'

import { revalidatePath } from 'next/cache'
import { requireOnboardedBusiness } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { businessSchema, bankAccountSchema } from '@/lib/validators'
import { STATE_NAME_BY_CODE } from '@/lib/india'

export type ActionResult = {
  ok: boolean
  error?: string
  fieldErrors?: Record<string, string>
}

function collectErrors(
  issues: readonly { path: PropertyKey[]; message: string }[],
): Record<string, string> {
  const out: Record<string, string> = {}
  for (const issue of issues) {
    out[issue.path.map((p) => String(p)).join('.')] = issue.message
  }
  return out
}

export async function updateBusiness(input: unknown): Promise<ActionResult> {
  const business = await requireOnboardedBusiness()
  const parsed = businessSchema.safeParse(input)
  if (!parsed.success) {
    return {
      ok: false,
      error: 'Please fix the highlighted fields.',
      fieldErrors: collectErrors(parsed.error.issues),
    }
  }
  const b = parsed.data
  await prisma.business.update({
    where: { id: business.id },
    data: {
      tradingName: b.tradingName,
      legalName: b.legalName,
      businessType: b.businessType,
      gstin: b.gstin ?? null,
      pan: b.pan ?? null,
      addressLine1: b.addressLine1,
      addressLine2: b.addressLine2 ?? null,
      city: b.city,
      state: STATE_NAME_BY_CODE[b.stateCode] ?? b.stateCode,
      stateCode: b.stateCode,
      pincode: b.pincode,
      contactEmail: b.contactEmail,
      contactPhone: b.contactPhone ?? null,
      website: b.website ?? null,
      invoicePrefix: b.invoicePrefix,
      defaultPaymentTermsDays: b.defaultPaymentTermsDays,
      defaultNotes: b.defaultNotes ?? null,
      defaultTerms: b.defaultTerms ?? null,
    },
  })
  revalidatePath('/settings')
  revalidatePath('/dashboard')
  return { ok: true }
}

export async function updateBankAccount(input: unknown): Promise<ActionResult> {
  const business = await requireOnboardedBusiness()
  const parsed = bankAccountSchema.safeParse(input)
  if (!parsed.success) {
    return {
      ok: false,
      error: 'Please fix the highlighted fields.',
      fieldErrors: collectErrors(parsed.error.issues),
    }
  }
  const bank = parsed.data
  const existing = business.bankAccounts[0]
  const data = {
    accountHolderName: bank.accountHolderName,
    accountNumber: bank.accountNumber,
    ifsc: bank.ifsc,
    bankName: bank.bankName,
    branch: bank.branch ?? null,
    accountType: bank.accountType ?? null,
    upiVpa: bank.upiVpa ?? null,
    isDefault: true,
  }
  if (existing) {
    await prisma.bankAccount.update({ where: { id: existing.id }, data })
  } else {
    await prisma.bankAccount.create({ data: { ...data, businessId: business.id } })
  }
  revalidatePath('/settings')
  return { ok: true }
}
