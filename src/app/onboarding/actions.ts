'use server'

import { redirect } from 'next/navigation'
import { requireUserId } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { onboardingSchema } from '@/lib/validators'
import { STATE_NAME_BY_CODE, INDIAN_STATES } from '@/lib/india'
import { lookupGstin, isGstLookupConfigured } from '@/lib/gst-lookup'
import { isValidGstin, panFromGstin, stateCodeFromGstin } from '@/lib/gstin'

export type OnboardingResult = {
  ok: boolean
  error?: string
  fieldErrors?: Record<string, string>
}

export type GstinFetchResult = {
  ok: boolean
  error?: string
  // Always-available offline derivations:
  pan?: string
  stateCode?: string
  // From the lookup provider (if configured):
  tradingName?: string
  legalName?: string
  addressLine1?: string
  city?: string
  pincode?: string
  configured: boolean
}

/**
 * Look up a GSTIN. PAN + state are derived offline from the GSTIN itself and
 * always returned; name/address come from the RapidAPI provider if configured.
 */
export async function fetchGstinDetails(gstinRaw: string): Promise<GstinFetchResult> {
  await requireUserId()
  const gstin = (gstinRaw ?? '').trim().toUpperCase()
  const configured = isGstLookupConfigured()

  if (!isValidGstin(gstin)) {
    return { ok: false, error: 'Enter a valid 15-character GSTIN.', configured }
  }

  // Offline derivations (no API).
  const pan = panFromGstin(gstin)
  const stateCode = stateCodeFromGstin(gstin)
  // Only accept a real Indian state code.
  const validState = INDIAN_STATES.some((s) => s.code === stateCode)
  const base: GstinFetchResult = {
    ok: true,
    pan,
    stateCode: validState ? stateCode : undefined,
    configured,
  }

  if (!configured) {
    return {
      ...base,
      error:
        'Name/address auto-fill needs a GST API key (RapidAPI). PAN and state were filled from the GSTIN.',
    }
  }

  const res = await lookupGstin(gstin)
  if (!res.ok) {
    return { ...base, error: res.error }
  }

  return {
    ...base,
    tradingName: res.data.tradeName ?? res.data.legalName,
    legalName: res.data.legalName ?? res.data.tradeName,
    addressLine1: res.data.addressLine1,
    city: res.data.city,
    pincode: res.data.pincode,
  }
}

export async function completeOnboarding(input: unknown): Promise<OnboardingResult> {
  const userId = await requireUserId()

  const parsed = onboardingSchema.safeParse(input)
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {}
    for (const issue of parsed.error.issues) {
      fieldErrors[issue.path.join('.')] = issue.message
    }
    return { ok: false, error: 'Please fix the highlighted fields.', fieldErrors }
  }

  const { business, bank } = parsed.data
  const stateName = STATE_NAME_BY_CODE[business.stateCode] ?? business.stateCode

  const existing = await prisma.business.findUnique({
    where: { clerkUserId: userId },
    select: { id: true },
  })

  const businessData = {
    tradingName: business.tradingName,
    legalName: business.legalName,
    businessType: business.businessType,
    gstin: business.gstin ?? null,
    pan: business.pan ?? null,
    addressLine1: business.addressLine1,
    addressLine2: business.addressLine2 ?? null,
    city: business.city,
    state: stateName,
    stateCode: business.stateCode,
    pincode: business.pincode,
    contactEmail: business.contactEmail,
    contactPhone: business.contactPhone ?? null,
    website: business.website ?? null,
    invoicePrefix: business.invoicePrefix,
    defaultPaymentTermsDays: business.defaultPaymentTermsDays,
    defaultNotes: business.defaultNotes ?? null,
    defaultTerms: business.defaultTerms ?? null,
    onboardingComplete: true,
  }

  const bankData = {
    accountHolderName: bank.accountHolderName,
    accountNumber: bank.accountNumber,
    ifsc: bank.ifsc,
    bankName: bank.bankName,
    branch: bank.branch ?? null,
    accountType: bank.accountType ?? null,
    upiVpa: bank.upiVpa ?? null,
    isDefault: true,
  }

  try {
    if (existing) {
      await prisma.$transaction([
        prisma.business.update({
          where: { id: existing.id },
          data: businessData,
        }),
        // Reset the default bank account for a clean re-onboard
        prisma.bankAccount.deleteMany({ where: { businessId: existing.id } }),
        prisma.bankAccount.create({
          data: { ...bankData, businessId: existing.id },
        }),
      ])
    } else {
      await prisma.business.create({
        data: {
          clerkUserId: userId,
          ...businessData,
          bankAccounts: { create: bankData },
        },
      })
    }
  } catch (err) {
    console.error('[onboarding] failed', err)
    return { ok: false, error: 'Something went wrong. Please try again.' }
  }

  redirect('/dashboard')
}
