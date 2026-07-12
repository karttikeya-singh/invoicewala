'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent } from '@/components/ui/card'
import { Field } from '@/components/ui/field'
import { GST_RATES } from '@/lib/india'
import { saveItem } from './actions'

export type ItemFormValues = {
  name: string
  description: string
  hsnSacCode: string
  unitPrice: string
  unit: string
  taxRatePct: string
  isService: string // 'true' | 'false'
}

const EMPTY: ItemFormValues = {
  name: '',
  description: '',
  hsnSacCode: '',
  unitPrice: '',
  unit: 'pcs',
  taxRatePct: '18',
  isService: 'false',
}

export function ItemForm({
  id = null,
  initial = EMPTY,
}: {
  id?: string | null
  initial?: ItemFormValues
}) {
  const router = useRouter()
  const [v, setV] = useState<ItemFormValues>(initial)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const set = (key: keyof ItemFormValues) => (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
  ) => setV((p) => ({ ...p, [key]: e.target.value }))

  function submit() {
    setFormError(null)
    startTransition(async () => {
      const res = await saveItem(id, {
        ...v,
        isService: v.isService === 'true',
      })
      if (res.ok) {
        router.push('/items')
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
        <Field label="Item name" error={errors.name} required className="sm:col-span-2">
          <Input value={v.name} onChange={set('name')} placeholder="Consulting services" />
        </Field>
        <Field label="Type" error={errors.isService}>
          <Select value={v.isService} onChange={set('isService')}>
            <option value="false">Goods</option>
            <option value="true">Service</option>
          </Select>
        </Field>
        <Field label={v.isService === 'true' ? 'SAC code' : 'HSN code'} error={errors.hsnSacCode}>
          <Input value={v.hsnSacCode} onChange={set('hsnSacCode')} placeholder="998311" />
        </Field>
        <Field label="Unit price (₹, excl. tax)" error={errors.unitPrice} required>
          <Input value={v.unitPrice} onChange={set('unitPrice')} inputMode="decimal" placeholder="1000" />
        </Field>
        <Field label="Unit" error={errors.unit}>
          <Input value={v.unit} onChange={set('unit')} placeholder="pcs / hrs / kg" />
        </Field>
        <Field label="GST rate" error={errors.taxRatePct}>
          <Select value={v.taxRatePct} onChange={set('taxRatePct')}>
            {GST_RATES.map((r) => (
              <option key={r} value={r}>{r}%</option>
            ))}
          </Select>
        </Field>
        <Field label="Description" error={errors.description} className="sm:col-span-2">
          <Textarea value={v.description} onChange={set('description')} />
        </Field>
        <div className="sm:col-span-2 flex items-center gap-3">
          <Button variant="primary" onClick={submit} disabled={pending}>
            {pending ? 'Saving…' : id ? 'Save changes' : 'Add item'}
          </Button>
          <Button variant="ghost" onClick={() => router.push('/items')} disabled={pending}>
            Cancel
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
