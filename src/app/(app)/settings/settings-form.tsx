'use client'

import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Field } from '@/components/ui/field'
import { INDIAN_STATES, BUSINESS_TYPE_LABELS } from '@/lib/india'
import { updateBusiness, updateBankAccount, type ActionResult } from './actions'

type BusinessFields = {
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
}

type BankFields = {
  accountHolderName: string
  accountNumber: string
  ifsc: string
  bankName: string
  branch: string
  accountType: string
  upiVpa: string
}

export function SettingsForm({
  business,
  bank,
}: {
  business: BusinessFields
  bank: BankFields
}) {
  return (
    <div className="space-y-6">
      <BusinessSection initial={business} />
      <BankSection initial={bank} />
    </div>
  )
}

function useSection<T extends Record<string, string>>(
  initial: T,
  action: (input: unknown) => Promise<ActionResult>,
) {
  const [values, setValues] = useState<T>(initial)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(
    null,
  )
  const [pending, startTransition] = useTransition()

  const set = (key: keyof T) => (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
  ) => setValues((p) => ({ ...p, [key]: e.target.value }))

  function save() {
    setMessage(null)
    startTransition(async () => {
      const res = await action(values)
      if (res.ok) {
        setErrors({})
        setMessage({ ok: true, text: 'Saved.' })
      } else {
        const mapped: Record<string, string> = {}
        for (const [k, v] of Object.entries(res.fieldErrors ?? {})) {
          mapped[k.split('.').pop() ?? k] = v
        }
        setErrors(mapped)
        setMessage({ ok: false, text: res.error ?? 'Could not save.' })
      }
    })
  }

  return { values, errors, message, pending, set, save }
}

function BusinessSection({ initial }: { initial: BusinessFields }) {
  const { values: v, errors, message, pending, set, save } = useSection(
    initial,
    updateBusiness,
  )
  return (
    <Card>
      <CardHeader>
        <CardTitle>Business details</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4 sm:grid-cols-2">
        <Field label="Trading name" error={errors.tradingName} required>
          <Input value={v.tradingName} onChange={set('tradingName')} />
        </Field>
        <Field label="Legal name" error={errors.legalName} required>
          <Input value={v.legalName} onChange={set('legalName')} />
        </Field>
        <Field label="Business type" error={errors.businessType} required>
          <Select value={v.businessType} onChange={set('businessType')}>
            {Object.entries(BUSINESS_TYPE_LABELS).map(([val, label]) => (
              <option key={val} value={val}>{label}</option>
            ))}
          </Select>
        </Field>
        <Field label="GSTIN" error={errors.gstin}>
          <Input value={v.gstin} onChange={set('gstin')} className="uppercase" />
        </Field>
        <Field label="PAN" error={errors.pan}>
          <Input value={v.pan} onChange={set('pan')} className="uppercase" />
        </Field>
        <div className="hidden sm:block" />
        <Field label="Address line 1" error={errors.addressLine1} required className="sm:col-span-2">
          <Input value={v.addressLine1} onChange={set('addressLine1')} />
        </Field>
        <Field label="Address line 2" error={errors.addressLine2} className="sm:col-span-2">
          <Input value={v.addressLine2} onChange={set('addressLine2')} />
        </Field>
        <Field label="City" error={errors.city} required>
          <Input value={v.city} onChange={set('city')} />
        </Field>
        <Field label="State (place of supply)" error={errors.stateCode} required>
          <Select value={v.stateCode} onChange={set('stateCode')}>
            <option value="">Select state…</option>
            {INDIAN_STATES.map((s) => (
              <option key={s.code} value={s.code}>{s.name}</option>
            ))}
          </Select>
        </Field>
        <Field label="PIN code" error={errors.pincode} required>
          <Input value={v.pincode} onChange={set('pincode')} inputMode="numeric" />
        </Field>
        <Field label="Contact email" error={errors.contactEmail} required>
          <Input type="email" value={v.contactEmail} onChange={set('contactEmail')} />
        </Field>
        <Field label="Contact phone" error={errors.contactPhone}>
          <Input value={v.contactPhone} onChange={set('contactPhone')} />
        </Field>
        <Field label="Website" error={errors.website}>
          <Input value={v.website} onChange={set('website')} />
        </Field>
        <Field label="Invoice prefix" error={errors.invoicePrefix} required>
          <Input value={v.invoicePrefix} onChange={set('invoicePrefix')} />
        </Field>
        <Field label="Payment terms (days)" error={errors.defaultPaymentTermsDays}>
          <Input value={v.defaultPaymentTermsDays} onChange={set('defaultPaymentTermsDays')} inputMode="numeric" />
        </Field>
        <Field label="Default notes" error={errors.defaultNotes} className="sm:col-span-2">
          <Textarea value={v.defaultNotes} onChange={set('defaultNotes')} />
        </Field>
        <Field label="Default terms" error={errors.defaultTerms} className="sm:col-span-2">
          <Textarea value={v.defaultTerms} onChange={set('defaultTerms')} />
        </Field>
        <div className="sm:col-span-2 flex items-center gap-3">
          <Button variant="primary" onClick={save} disabled={pending}>
            {pending ? 'Saving…' : 'Save business details'}
          </Button>
          {message && (
            <span className={message.ok ? 'text-sm text-green-600' : 'text-sm text-red-600'}>
              {message.text}
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

function BankSection({ initial }: { initial: BankFields }) {
  const { values: v, errors, message, pending, set, save } = useSection(
    initial,
    updateBankAccount,
  )
  return (
    <Card>
      <CardHeader>
        <CardTitle>Bank & UPI (shown on invoices)</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4 sm:grid-cols-2">
        <Field label="Account holder name" error={errors.accountHolderName} required className="sm:col-span-2">
          <Input value={v.accountHolderName} onChange={set('accountHolderName')} />
        </Field>
        <Field label="Account number" error={errors.accountNumber} required>
          <Input value={v.accountNumber} onChange={set('accountNumber')} inputMode="numeric" />
        </Field>
        <Field label="IFSC" error={errors.ifsc} required>
          <Input value={v.ifsc} onChange={set('ifsc')} className="uppercase" />
        </Field>
        <Field label="Bank name" error={errors.bankName} required>
          <Input value={v.bankName} onChange={set('bankName')} />
        </Field>
        <Field label="Branch" error={errors.branch}>
          <Input value={v.branch} onChange={set('branch')} />
        </Field>
        <Field label="Account type" error={errors.accountType}>
          <Select value={v.accountType} onChange={set('accountType')}>
            <option value="Current">Current</option>
            <option value="Savings">Savings</option>
          </Select>
        </Field>
        <Field label="UPI ID" error={errors.upiVpa}>
          <Input value={v.upiVpa} onChange={set('upiVpa')} placeholder="acme@okhdfcbank" />
        </Field>
        <div className="sm:col-span-2 flex items-center gap-3">
          <Button variant="primary" onClick={save} disabled={pending}>
            {pending ? 'Saving…' : 'Save bank details'}
          </Button>
          {message && (
            <span className={message.ok ? 'text-sm text-green-600' : 'text-sm text-red-600'}>
              {message.text}
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
