'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent } from '@/components/ui/card'
import { Field } from '@/components/ui/field'
import { INDIAN_STATES } from '@/lib/india'
import { saveCustomer } from './actions'

export type CustomerFormValues = {
  name: string
  email: string
  phone: string
  billingAddressLine1: string
  billingAddressLine2: string
  billingCity: string
  billingStateCode: string
  billingPincode: string
  gstin: string
  notes: string
}

const EMPTY: CustomerFormValues = {
  name: '',
  email: '',
  phone: '',
  billingAddressLine1: '',
  billingAddressLine2: '',
  billingCity: '',
  billingStateCode: '',
  billingPincode: '',
  gstin: '',
  notes: '',
}

export function CustomerForm({
  id = null,
  initial = EMPTY,
}: {
  id?: string | null
  initial?: CustomerFormValues
}) {
  const router = useRouter()
  const [v, setV] = useState<CustomerFormValues>(initial)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const set = (key: keyof CustomerFormValues) => (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
  ) => setV((p) => ({ ...p, [key]: e.target.value }))

  function submit() {
    setFormError(null)
    startTransition(async () => {
      const res = await saveCustomer(id, v)
      if (res.ok) {
        router.push('/customers')
        router.refresh()
      } else {
        setErrors(
          Object.fromEntries(
            Object.entries(res.fieldErrors ?? {}).map(([k, val]) => [
              k.split('.').pop() ?? k,
              val,
            ]),
          ),
        )
        setFormError(res.error ?? 'Could not save.')
      }
    })
  }

  return (
    <Card>
      <CardContent className="grid gap-4 pt-6 sm:grid-cols-2">
        {formError && (
          <div className="sm:col-span-2 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
            {formError}
          </div>
        )}
        <Field label="Customer name" error={errors.name} required className="sm:col-span-2">
          <Input value={v.name} onChange={set('name')} placeholder="Globex Pvt Ltd" />
        </Field>
        <Field label="Email" error={errors.email}>
          <Input type="email" value={v.email} onChange={set('email')} placeholder="ap@globex.com" />
        </Field>
        <Field label="Phone" error={errors.phone}>
          <Input value={v.phone} onChange={set('phone')} />
        </Field>
        <Field label="GSTIN" error={errors.gstin}>
          <Input value={v.gstin} onChange={set('gstin')} className="uppercase" />
        </Field>
        <Field label="State (place of supply)" error={errors.billingStateCode} hint="Drives CGST/SGST vs IGST on invoices">
          <Select value={v.billingStateCode} onChange={set('billingStateCode')}>
            <option value="">Select state…</option>
            {INDIAN_STATES.map((s) => (
              <option key={s.code} value={s.code}>{s.name}</option>
            ))}
          </Select>
        </Field>
        <Field label="Billing address line 1" error={errors.billingAddressLine1} className="sm:col-span-2">
          <Input value={v.billingAddressLine1} onChange={set('billingAddressLine1')} />
        </Field>
        <Field label="Billing address line 2" error={errors.billingAddressLine2} className="sm:col-span-2">
          <Input value={v.billingAddressLine2} onChange={set('billingAddressLine2')} />
        </Field>
        <Field label="City" error={errors.billingCity}>
          <Input value={v.billingCity} onChange={set('billingCity')} />
        </Field>
        <Field label="PIN code" error={errors.billingPincode}>
          <Input value={v.billingPincode} onChange={set('billingPincode')} inputMode="numeric" />
        </Field>
        <Field label="Notes" error={errors.notes} className="sm:col-span-2">
          <Textarea value={v.notes} onChange={set('notes')} />
        </Field>
        <div className="sm:col-span-2 flex items-center gap-3">
          <Button variant="primary" onClick={submit} disabled={pending}>
            {pending ? 'Saving…' : id ? 'Save changes' : 'Add customer'}
          </Button>
          <Button variant="ghost" onClick={() => router.push('/customers')} disabled={pending}>
            Cancel
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
