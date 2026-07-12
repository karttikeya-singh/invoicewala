'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Trash2, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent } from '@/components/ui/card'
import { Field } from '@/components/ui/field'
import { INDIAN_STATES, GST_RATES, STATE_NAME_BY_CODE } from '@/lib/india'
import { formatINR, toRupees } from '@/lib/money'
import { computeInvoice, type GstLineInput } from '@/lib/gst'
import { saveInvoice, finalizeInvoice } from './actions'

export type CustomerOption = { id: string; name: string; stateCode: string | null }
export type ItemOption = {
  id: string
  name: string
  description: string | null
  hsnSacCode: string | null
  unitPrice: number // paise
  unit: string
  taxRatePct: number
}
export type BusinessInfo = {
  stateCode: string
  defaultPaymentTermsDays: number
  defaultNotes: string | null
  defaultTerms: string | null
}

type Row = {
  key: string
  itemId: string
  name: string
  description: string
  hsnSac: string
  quantity: string
  unit: string
  unitPrice: string // rupees
  discountPct: string
  taxRatePct: string
}

export type InitialInvoice = {
  id: string
  customerId: string
  issueDate: string
  dueDate: string
  placeOfSupplyStateCode: string
  notes: string
  terms: string
  lineItems: Omit<Row, 'key'>[]
}

let rowSeq = 0
const nextKey = () => `r${rowSeq++}`

function emptyRow(): Row {
  return {
    key: nextKey(),
    itemId: '',
    name: '',
    description: '',
    hsnSac: '',
    quantity: '1',
    unit: 'pcs',
    unitPrice: '',
    discountPct: '0',
    taxRatePct: '18',
  }
}

function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr)
  d.setDate(d.getDate() + days)
  return d.toISOString().slice(0, 10)
}

export function InvoiceBuilder({
  customers,
  items,
  business,
  initial = null,
}: {
  customers: CustomerOption[]
  items: ItemOption[]
  business: BusinessInfo
  initial?: InitialInvoice | null
}) {
  const router = useRouter()
  const today = new Date().toISOString().slice(0, 10)

  const [customerId, setCustomerId] = useState(initial?.customerId ?? '')
  const [placeOfSupply, setPlaceOfSupply] = useState(
    initial?.placeOfSupplyStateCode ?? '',
  )
  const [issueDate, setIssueDate] = useState(initial?.issueDate ?? today)
  const [dueDate, setDueDate] = useState(
    initial?.dueDate ?? addDays(today, business.defaultPaymentTermsDays),
  )
  const [notes, setNotes] = useState(initial?.notes ?? business.defaultNotes ?? '')
  const [terms, setTerms] = useState(initial?.terms ?? business.defaultTerms ?? '')
  const [rows, setRows] = useState<Row[]>(
    initial
      ? initial.lineItems.map((l) => ({ ...l, key: nextKey() }))
      : [emptyRow()],
  )
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const intraState = !!placeOfSupply && business.stateCode === placeOfSupply

  const totals = useMemo(() => {
    const inputs: GstLineInput[] = rows.map((r) => ({
      quantity: parseFloat(r.quantity) || 0,
      unitPrice: Math.round((parseFloat(r.unitPrice) || 0) * 100),
      discountPct: parseFloat(r.discountPct) || 0,
      taxRatePct: parseFloat(r.taxRatePct) || 0,
    }))
    return computeInvoice(inputs, intraState)
  }, [rows, intraState])

  function onSelectCustomer(id: string) {
    setCustomerId(id)
    const c = customers.find((x) => x.id === id)
    if (c?.stateCode && !placeOfSupply) setPlaceOfSupply(c.stateCode)
  }

  function updateRow(key: string, patch: Partial<Row>) {
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)))
  }

  function onPickItem(key: string, itemId: string) {
    if (!itemId) {
      updateRow(key, { itemId: '' })
      return
    }
    const it = items.find((x) => x.id === itemId)
    if (!it) return
    updateRow(key, {
      itemId,
      name: it.name,
      description: it.description ?? '',
      hsnSac: it.hsnSacCode ?? '',
      unit: it.unit,
      unitPrice: String(toRupees(it.unitPrice)),
      taxRatePct: String(it.taxRatePct),
    })
  }

  function addRow() {
    setRows((prev) => [...prev, emptyRow()])
  }
  function removeRow(key: string) {
    setRows((prev) => (prev.length > 1 ? prev.filter((r) => r.key !== key) : prev))
  }

  function buildPayload() {
    return {
      customerId,
      issueDate,
      dueDate,
      placeOfSupplyStateCode: placeOfSupply,
      currency: 'INR',
      notes,
      terms,
      lineItems: rows.map((r) => ({
        itemId: r.itemId || undefined,
        name: r.name,
        description: r.description,
        hsnSac: r.hsnSac,
        quantity: r.quantity,
        unit: r.unit,
        unitPrice: r.unitPrice,
        discountPct: r.discountPct,
        taxRatePct: r.taxRatePct,
      })),
    }
  }

  function handle(finalize: boolean) {
    setFormError(null)
    setErrors({})
    startTransition(async () => {
      const res = await saveInvoice(initial?.id ?? null, buildPayload())
      if (!res.ok || !res.data) {
        setErrors(
          Object.fromEntries(
            Object.entries(res.fieldErrors ?? {}).map(([k, v]) => [k, v]),
          ),
        )
        setFormError(res.error ?? 'Could not save.')
        return
      }
      if (finalize) {
        const fin = await finalizeInvoice(res.data.id)
        if (!fin.ok) {
          setFormError(fin.error ?? 'Saved as draft, but could not finalize.')
          router.push(`/invoices/${res.data.id}`)
          router.refresh()
          return
        }
      }
      router.push(`/invoices/${res.data.id}`)
      router.refresh()
    })
  }

  return (
    <div className="space-y-4">
      {formError && (
        <div className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {formError}
        </div>
      )}

      {/* Header details */}
      <Card>
        <CardContent className="grid gap-4 pt-6 sm:grid-cols-2">
          <Field label="Customer" error={errors.customerId} required>
            <Select value={customerId} onChange={(e) => onSelectCustomer(e.target.value)}>
              <option value="">Select customer…</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </Select>
          </Field>
          <Field
            label="Place of supply"
            error={errors.placeOfSupplyStateCode}
            required
            hint={
              placeOfSupply
                ? intraState
                  ? 'Intra-state → CGST + SGST'
                  : 'Inter-state → IGST'
                : undefined
            }
          >
            <Select value={placeOfSupply} onChange={(e) => setPlaceOfSupply(e.target.value)}>
              <option value="">Select state…</option>
              {INDIAN_STATES.map((s) => (
                <option key={s.code} value={s.code}>{s.name}</option>
              ))}
            </Select>
          </Field>
          <Field label="Issue date" error={errors.issueDate} required>
            <Input type="date" value={issueDate} onChange={(e) => setIssueDate(e.target.value)} />
          </Field>
          <Field label="Due date" error={errors.dueDate} required>
            <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </Field>
        </CardContent>
      </Card>

      {/* Line items */}
      <Card>
        <CardContent className="pt-6">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Line items</h3>
            {customers.length === 0 && (
              <span className="text-xs text-amber-600">
                Tip: add a customer first.
              </span>
            )}
          </div>
          {errors.lineItems && (
            <p className="mb-2 text-xs text-red-600">{errors.lineItems}</p>
          )}

          <div className="space-y-3">
            {rows.map((r, i) => {
              const lr = totals.lines[i]
              return (
                <div key={r.key} className="rounded-lg border border-slate-200 p-3">
                  <div className="grid gap-2 sm:grid-cols-12">
                    {items.length > 0 && (
                      <div className="sm:col-span-12">
                        <Select
                          value={r.itemId}
                          onChange={(e) => onPickItem(r.key, e.target.value)}
                          className="h-9 text-xs"
                        >
                          <option value="">— Pick from catalog (optional) —</option>
                          {items.map((it) => (
                            <option key={it.id} value={it.id}>
                              {it.name} · {formatINR(it.unitPrice)} · {it.taxRatePct}%
                            </option>
                          ))}
                        </Select>
                      </div>
                    )}
                    <div className="sm:col-span-4">
                      <Input
                        placeholder="Item / description"
                        value={r.name}
                        onChange={(e) => updateRow(r.key, { name: e.target.value })}
                        className="h-9"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <Input
                        placeholder="HSN/SAC"
                        value={r.hsnSac}
                        onChange={(e) => updateRow(r.key, { hsnSac: e.target.value })}
                        className="h-9"
                      />
                    </div>
                    <div className="sm:col-span-1">
                      <Input
                        placeholder="Qty"
                        inputMode="decimal"
                        value={r.quantity}
                        onChange={(e) => updateRow(r.key, { quantity: e.target.value })}
                        className="h-9"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <Input
                        placeholder="Rate ₹"
                        inputMode="decimal"
                        value={r.unitPrice}
                        onChange={(e) => updateRow(r.key, { unitPrice: e.target.value })}
                        className="h-9"
                      />
                    </div>
                    <div className="sm:col-span-1">
                      <Input
                        placeholder="Disc%"
                        inputMode="decimal"
                        value={r.discountPct}
                        onChange={(e) => updateRow(r.key, { discountPct: e.target.value })}
                        className="h-9"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <Select
                        value={r.taxRatePct}
                        onChange={(e) => updateRow(r.key, { taxRatePct: e.target.value })}
                        className="h-9 text-xs"
                      >
                        {GST_RATES.map((g) => (
                          <option key={g} value={g}>GST {g}%</option>
                        ))}
                      </Select>
                    </div>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                    <span>
                      Taxable {formatINR(lr?.lineSubtotal ?? 0)} · Tax{' '}
                      {formatINR(lr?.taxAmount ?? 0)} ·{' '}
                      <span className="font-medium text-slate-700">
                        Line {formatINR(lr?.lineTotal ?? 0)}
                      </span>
                    </span>
                    <button
                      onClick={() => removeRow(r.key)}
                      className="text-slate-400 hover:text-red-600 disabled:opacity-30"
                      disabled={rows.length === 1}
                      title="Remove line"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>

          <Button variant="outline" size="sm" onClick={addRow} className="mt-3">
            <Plus className="h-4 w-4" /> Add line
          </Button>
        </CardContent>
      </Card>

      {/* Totals + notes */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardContent className="grid gap-4 pt-6">
            <Field label="Notes">
              <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
            </Field>
            <Field label="Terms & conditions">
              <Textarea value={terms} onChange={(e) => setTerms(e.target.value)} />
            </Field>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <dl className="space-y-2 text-sm">
              <Row2 label="Subtotal (taxable)" value={formatINR(totals.subtotal)} />
              {totals.discountTotal > 0 && (
                <Row2 label="Discount" value={`− ${formatINR(totals.discountTotal)}`} />
              )}
              {intraState ? (
                <>
                  <Row2 label="CGST" value={formatINR(totals.cgstTotal)} />
                  <Row2 label="SGST" value={formatINR(totals.sgstTotal)} />
                </>
              ) : (
                <Row2 label="IGST" value={formatINR(totals.igstTotal)} />
              )}
              <div className="border-t border-slate-200 pt-2">
                <Row2
                  label="Grand total"
                  value={formatINR(totals.grandTotal)}
                  strong
                />
              </div>
            </dl>
            {placeOfSupply && (
              <p className="mt-3 text-xs text-slate-400">
                Place of supply: {STATE_NAME_BY_CODE[placeOfSupply]} ·{' '}
                {intraState ? 'Intra-state (CGST+SGST)' : 'Inter-state (IGST)'}
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="flex items-center gap-3">
        <Button variant="primary" onClick={() => handle(true)} disabled={pending}>
          {pending ? 'Working…' : 'Finalize invoice'}
        </Button>
        <Button variant="outline" onClick={() => handle(false)} disabled={pending}>
          Save as draft
        </Button>
      </div>
    </div>
  )
}

function Row2({
  label,
  value,
  strong,
}: {
  label: string
  value: string
  strong?: boolean
}) {
  return (
    <div className="flex items-center justify-between">
      <dt className={strong ? 'font-semibold text-slate-900' : 'text-slate-500'}>
        {label}
      </dt>
      <dd className={strong ? 'text-base font-bold text-slate-900' : 'text-slate-700'}>
        {value}
      </dd>
    </div>
  )
}
