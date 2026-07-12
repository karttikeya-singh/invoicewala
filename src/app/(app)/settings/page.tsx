import { requireOnboardedBusiness } from '@/lib/auth'
import { SettingsForm } from './settings-form'

export default async function SettingsPage() {
  const business = await requireOnboardedBusiness()
  const bank = business.bankAccounts[0] ?? null

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-1 text-2xl font-bold text-slate-900">Settings</h1>
      <p className="mb-6 text-sm text-slate-500">
        Update the business and bank details shown on your invoices.
      </p>
      <SettingsForm
        business={{
          tradingName: business.tradingName,
          legalName: business.legalName,
          businessType: business.businessType,
          gstin: business.gstin ?? '',
          pan: business.pan ?? '',
          addressLine1: business.addressLine1,
          addressLine2: business.addressLine2 ?? '',
          city: business.city,
          stateCode: business.stateCode,
          pincode: business.pincode,
          contactEmail: business.contactEmail,
          contactPhone: business.contactPhone ?? '',
          website: business.website ?? '',
          invoicePrefix: business.invoicePrefix,
          defaultPaymentTermsDays: String(business.defaultPaymentTermsDays),
          defaultNotes: business.defaultNotes ?? '',
          defaultTerms: business.defaultTerms ?? '',
        }}
        bank={{
          accountHolderName: bank?.accountHolderName ?? '',
          accountNumber: bank?.accountNumber ?? '',
          ifsc: bank?.ifsc ?? '',
          bankName: bank?.bankName ?? '',
          branch: bank?.branch ?? '',
          accountType: bank?.accountType ?? 'Current',
          upiVpa: bank?.upiVpa ?? '',
        }}
      />
    </div>
  )
}
