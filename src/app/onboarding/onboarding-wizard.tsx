'use client'

import { useState, useTransition } from 'react'
import { Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent } from '@/components/ui/card'
import { INDIAN_STATES, BUSINESS_TYPE_LABELS } from '@/lib/india'
import { isValidGstin, panFromGstin, stateCodeFromGstin } from '@/lib/gstin'
import { completeOnboarding, fetchGstinDetails } from './actions'

type Fields = {
  // business
  tradingName: string
  legalName: string
  businessType: string
  gstin: string
  pan: string
  addressLine1: string
  addressLine2: string
  city: string
  stateCode: string
  pincode: string
  contactEmail: string
  contactPhone: string
  website: string
  invoicePrefix: string
  defaultPaymentTermsDays: string
  defaultNotes: string
  defaultTerms: string
  // bank
  accountHolderName: string
  accountNumber: string
  ifsc: string
  bankName: string
  branch: string
  accountType: string
  upiVpa: string
}

const STEPS = ['Business', 'Address', 'Preferences', 'Bank & UPI'] as const

const STEP_OF_FIELD: Record<string, number> = {
  'business.tradingName': 0,
  'business.legalName': 0,
  'business.businessType': 0,
  'business.gstin': 0,
  'business.pan': 0,
  'business.addressLine1': 1,
  'business.addressLine2': 1,
  'business.city': 1,
  'business.stateCode': 1,
  'business.pincode': 1,
  'business.contactEmail': 2,
  'business.contactPhone': 2,
  'business.website': 2,
  'business.invoicePrefix': 2,
  'business.defaultPaymentTermsDays': 2,
  'business.defaultNotes': 2,
  'business.defaultTerms': 2,
  'bank.accountHolderName': 3,
  'bank.accountNumber': 3,
  'bank.ifsc': 3,
  'bank.bankName': 3,
  'bank.branch': 3,
  'bank.accountType': 3,
  'bank.upiVpa': 3,
}

export function OnboardingWizard({ defaultEmail }: { defaultEmail: string }) {
  const [step, setStep] = useState(0)
  const [pending, startTransition] = useTransition()
  const [gstPending, startGstTransition] = useTransition()
  const [gstMsg, setGstMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [f, setF] = useState<Fields>({
    tradingName: '',
    legalName: '',
    businessType: 'SOLE_PROP',
    gstin: '',
    pan: '',
    addressLine1: '',
    addressLine2: '',
    city: '',
    stateCode: '',
    pincode: '',
    contactEmail: defaultEmail,
    contactPhone: '',
    website: '',
    invoicePrefix: 'INV-',
    defaultPaymentTermsDays: '15',
    defaultNotes: '',
    defaultTerms: '',
    accountHolderName: '',
    accountNumber: '',
    ifsc: '',
    bankName: '',
    branch: '',
    accountType: 'Current',
    upiVpa: '',
  })

  const isSoleProp = f.businessType === 'SOLE_PROP'

  const set = (key: keyof Fields) => (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
  ) => setF((prev) => ({ ...prev, [key]: e.target.value }))

  // GSTIN entry → instantly derive PAN + state offline.
  function onGstinChange(e: React.ChangeEvent<HTMLInputElement>) {
    const gstin = e.target.value.toUpperCase()
    setGstMsg(null)
    setF((prev) => {
      const next = { ...prev, gstin }
      if (isValidGstin(gstin)) {
        next.pan = panFromGstin(gstin)
        const sc = stateCodeFromGstin(gstin)
        if (INDIAN_STATES.some((s) => s.code === sc)) next.stateCode = sc
      }
      return next
    })
  }

  function onFetchGstin() {
    setGstMsg(null)
    startGstTransition(async () => {
      const res = await fetchGstinDetails(f.gstin)
      if (!res.ok) {
        setGstMsg({ ok: false, text: res.error ?? 'Lookup failed.' })
        return
      }
      setF((prev) => ({
        ...prev,
        pan: res.pan ?? prev.pan,
        stateCode: res.stateCode ?? prev.stateCode,
        tradingName: res.tradingName ?? prev.tradingName,
        legalName: res.legalName ?? prev.legalName,
        addressLine1: res.addressLine1 ?? prev.addressLine1,
        city: res.city ?? prev.city,
        pincode: res.pincode ?? prev.pincode,
      }))
      setGstMsg({
        ok: true,
        text: res.configured
          ? 'Details fetched and filled in.'
          : (res.error ?? 'PAN and state filled from GSTIN.'),
      })
    })
  }

  function requiredForStep(s: number): string[] {
    if (s === 0) {
      const base = ['businessType', 'tradingName', 'legalName']
      return isSoleProp ? [...base, 'pan'] : [...base, 'gstin']
    }
    if (s === 1) return ['addressLine1', 'city', 'stateCode', 'pincode']
    if (s === 2) return ['contactEmail']
    return ['accountHolderName', 'accountNumber', 'ifsc', 'bankName']
  }

  function validateStep(): boolean {
    const missing: Record<string, string> = {}
    for (const key of requiredForStep(step)) {
      if (!f[key as keyof Fields]?.trim()) missing[key] = 'Required'
    }
    setErrors(missing)
    return Object.keys(missing).length === 0
  }

  function next() {
    setFormError(null)
    if (validateStep()) setStep((s) => Math.min(s + 1, STEPS.length - 1))
  }

  function back() {
    setFormError(null)
    setErrors({})
    setStep((s) => Math.max(s - 1, 0))
  }

  function submit() {
    if (!validateStep()) return
    setFormError(null)
    const payload = {
      business: {
        tradingName: f.tradingName,
        legalName: f.legalName,
        businessType: f.businessType,
        gstin: f.gstin,
        pan: f.pan,
        addressLine1: f.addressLine1,
        addressLine2: f.addressLine2,
        city: f.city,
        stateCode: f.stateCode,
        pincode: f.pincode,
        contactEmail: f.contactEmail,
        contactPhone: f.contactPhone,
        website: f.website,
        invoicePrefix: f.invoicePrefix,
        defaultPaymentTermsDays: f.defaultPaymentTermsDays,
        defaultNotes: f.defaultNotes,
        defaultTerms: f.defaultTerms,
      },
      bank: {
        accountHolderName: f.accountHolderName,
        accountNumber: f.accountNumber,
        ifsc: f.ifsc,
        bankName: f.bankName,
        branch: f.branch,
        accountType: f.accountType,
        upiVpa: f.upiVpa,
      },
    }

    startTransition(async () => {
      const res = await completeOnboarding(payload)
      if (res && !res.ok) {
        setFormError(res.error ?? 'Please review your details.')
        if (res.fieldErrors) {
          const mapped: Record<string, string> = {}
          let firstStep = step
          let found = false
          for (const [path, msg] of Object.entries(res.fieldErrors)) {
            const local = path.split('.')[1] ?? path
            mapped[local] = msg
            if (!found && STEP_OF_FIELD[path] !== undefined) {
              firstStep = STEP_OF_FIELD[path]
              found = true
            }
          }
          setErrors(mapped)
          setStep(firstStep)
        }
      }
    })
  }

  return (
    <Card>
      <CardContent className="pt-6">
        {/* Stepper */}
        <ol className="mb-6 flex items-center gap-2">
          {STEPS.map((label, i) => (
            <li key={label} className="flex flex-1 items-center gap-2">
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                  i <= step ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-400'
                }`}
              >
                {i + 1}
              </span>
              <span
                className={`hidden text-xs font-medium sm:inline ${
                  i <= step ? 'text-slate-900' : 'text-slate-400'
                }`}
              >
                {label}
              </span>
              {i < STEPS.length - 1 && <span className="h-px flex-1 bg-slate-200" />}
            </li>
          ))}
        </ol>

        {formError && (
          <div className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
            {formError}
          </div>
        )}

        {step === 0 && (
          <div className="grid gap-4 sm:grid-cols-2">
            {/* Business type FIRST — drives what we ask for */}
            <Field label="Business type" error={errors.businessType} required className="sm:col-span-2">
              <Select value={f.businessType} onChange={set('businessType')}>
                {Object.entries(BUSINESS_TYPE_LABELS).map(([v, label]) => (
                  <option key={v} value={v}>{label}</option>
                ))}
              </Select>
            </Field>

            {isSoleProp ? (
              <>
                <Field
                  label="PAN"
                  error={errors.pan}
                  required
                  hint="Sole proprietors are identified by PAN."
                >
                  <Input
                    value={f.pan}
                    onChange={set('pan')}
                    placeholder="ABCDE1234F"
                    className="uppercase"
                  />
                </Field>
                <Field label="GSTIN (optional)" error={errors.gstin} hint="Add if you're GST-registered.">
                  <Input
                    value={f.gstin}
                    onChange={onGstinChange}
                    placeholder="27ABCDE1234F1Z5"
                    className="uppercase"
                  />
                </Field>
              </>
            ) : (
              <>
                <div className="sm:col-span-2">
                  <Label>
                    GSTIN <span className="text-red-500">*</span>
                  </Label>
                  <div className="flex gap-2">
                    <Input
                      value={f.gstin}
                      onChange={onGstinChange}
                      placeholder="27ABCDE1234F1Z5"
                      className="uppercase"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={onFetchGstin}
                      disabled={gstPending || !isValidGstin(f.gstin)}
                    >
                      <Search className="h-4 w-4" />
                      {gstPending ? 'Fetching…' : 'Fetch details'}
                    </Button>
                  </div>
                  {errors.gstin && <p className="mt-1 text-xs text-red-600">{errors.gstin}</p>}
                  {gstMsg && (
                    <p className={`mt-1 text-xs ${gstMsg.ok ? 'text-green-600' : 'text-amber-600'}`}>
                      {gstMsg.text}
                    </p>
                  )}
                </div>
                <Field label="PAN" error={errors.pan} hint="Auto-filled from GSTIN.">
                  <Input value={f.pan} onChange={set('pan')} placeholder="ABCDE1234F" className="uppercase" />
                </Field>
              </>
            )}

            <Field label="Trading name" error={errors.tradingName} required>
              <Input value={f.tradingName} onChange={set('tradingName')} placeholder="Acme Traders" />
            </Field>
            <Field label="Legal name" error={errors.legalName} required>
              <Input value={f.legalName} onChange={set('legalName')} placeholder="Acme Traders Pvt Ltd" />
            </Field>
          </div>
        )}

        {step === 1 && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Address line 1" error={errors.addressLine1} required className="sm:col-span-2">
              <Input value={f.addressLine1} onChange={set('addressLine1')} placeholder="123 MG Road" />
            </Field>
            <Field label="Address line 2" error={errors.addressLine2} className="sm:col-span-2">
              <Input value={f.addressLine2} onChange={set('addressLine2')} placeholder="Near City Mall" />
            </Field>
            <Field label="City" error={errors.city} required>
              <Input value={f.city} onChange={set('city')} placeholder="Bengaluru" />
            </Field>
            <Field label="State (place of supply)" error={errors.stateCode} required>
              <Select value={f.stateCode} onChange={set('stateCode')}>
                <option value="">Select state…</option>
                {INDIAN_STATES.map((s) => (
                  <option key={s.code} value={s.code}>{s.name}</option>
                ))}
              </Select>
            </Field>
            <Field label="PIN code" error={errors.pincode} required>
              <Input value={f.pincode} onChange={set('pincode')} placeholder="560001" inputMode="numeric" />
            </Field>
          </div>
        )}

        {step === 2 && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Contact email" error={errors.contactEmail} required>
              <Input type="email" value={f.contactEmail} onChange={set('contactEmail')} placeholder="billing@acme.com" />
            </Field>
            <Field label="Contact phone" error={errors.contactPhone}>
              <Input value={f.contactPhone} onChange={set('contactPhone')} placeholder="+91 98765 43210" />
            </Field>
            <Field label="Website (optional)" error={errors.website} className="sm:col-span-2">
              <Input value={f.website} onChange={set('website')} placeholder="https://acme.com" />
            </Field>
            <Field label="Payment terms (days)" error={errors.defaultPaymentTermsDays}>
              <Input value={f.defaultPaymentTermsDays} onChange={set('defaultPaymentTermsDays')} inputMode="numeric" />
            </Field>
            <div className="rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-500 sm:self-end">
              Invoices are numbered automatically ({f.invoicePrefix}0001,{' '}
              {f.invoicePrefix}0002…). You can change the prefix later in Settings.
            </div>
            <Field label="Default invoice notes" error={errors.defaultNotes} className="sm:col-span-2">
              <Textarea value={f.defaultNotes} onChange={set('defaultNotes')} placeholder="Thank you for your business!" />
            </Field>
            <Field label="Default terms & conditions" error={errors.defaultTerms} className="sm:col-span-2">
              <Textarea value={f.defaultTerms} onChange={set('defaultTerms')} placeholder="Payment due within 15 days." />
            </Field>
          </div>
        )}

        {step === 3 && (
          <div className="grid gap-4 sm:grid-cols-2">
            <p className="sm:col-span-2 -mb-1 text-sm text-slate-500">
              These bank details are shown on your invoices so customers can pay you.
            </p>
            <Field label="Account holder name" error={errors.accountHolderName} required className="sm:col-span-2">
              <Input value={f.accountHolderName} onChange={set('accountHolderName')} placeholder="Acme Traders Pvt Ltd" />
            </Field>
            <Field label="Account number" error={errors.accountNumber} required>
              <Input value={f.accountNumber} onChange={set('accountNumber')} inputMode="numeric" />
            </Field>
            <Field label="IFSC" error={errors.ifsc} required>
              <Input value={f.ifsc} onChange={set('ifsc')} placeholder="HDFC0001234" className="uppercase" />
            </Field>
            <Field label="Bank name" error={errors.bankName} required>
              <Input value={f.bankName} onChange={set('bankName')} placeholder="HDFC Bank" />
            </Field>
            <Field label="Branch" error={errors.branch}>
              <Input value={f.branch} onChange={set('branch')} placeholder="MG Road, Bengaluru" />
            </Field>
            <Field label="Account type" error={errors.accountType}>
              <Select value={f.accountType} onChange={set('accountType')}>
                <option value="Current">Current</option>
                <option value="Savings">Savings</option>
              </Select>
            </Field>
            <Field label="UPI ID (optional)" error={errors.upiVpa}>
              <Input value={f.upiVpa} onChange={set('upiVpa')} placeholder="acme@okhdfcbank" />
            </Field>
          </div>
        )}

        <div className="mt-8 flex items-center justify-between">
          <Button variant="ghost" onClick={back} disabled={step === 0 || pending}>
            Back
          </Button>
          {step < STEPS.length - 1 ? (
            <Button variant="primary" onClick={next}>
              Continue
            </Button>
          ) : (
            <Button variant="primary" onClick={submit} disabled={pending}>
              {pending ? 'Saving…' : 'Finish setup'}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

function Field({
  label,
  error,
  required,
  hint,
  className,
  children,
}: {
  label: string
  error?: string
  required?: boolean
  hint?: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <div className={className}>
      <Label>
        {label}
        {required && <span className="text-red-500"> *</span>}
      </Label>
      {children}
      {hint && !error && <p className="mt-1 text-xs text-slate-400">{hint}</p>}
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  )
}
