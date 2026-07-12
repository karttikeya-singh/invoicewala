'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Field } from '@/components/ui/field'
import { formatINR, toRupees } from '@/lib/money'
import { recordManualPayment } from './actions'

const METHOD_LABELS: Record<string, string> = {
  RAZORPAY: 'Razorpay',
  UPI: 'UPI',
  BANK_TRANSFER: 'Bank transfer',
  CASH: 'Cash',
  OTHER: 'Other',
}

export type PaymentRow = {
  id: string
  amount: number
  method: string
  status: string
  paidAt: string
  notes: string | null
}

export function PaymentsPanel({
  invoiceId,
  status,
  amountDue,
  payments,
}: {
  invoiceId: string
  status: string
  amountDue: number
  payments: PaymentRow[]
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [amount, setAmount] = useState(String(toRupees(amountDue)))
  const [method, setMethod] = useState('BANK_TRANSFER')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const canRecord =
    amountDue > 0 && status !== 'DRAFT' && status !== 'VOID'
  const captured = payments.filter((p) => p.status === 'CAPTURED')

  function submit() {
    setError(null)
    startTransition(async () => {
      const res = await recordManualPayment(invoiceId, { amount, method, notes })
      if (!res.ok) setError(res.error ?? 'Could not record payment.')
      else {
        setOpen(false)
        setNotes('')
        router.refresh()
      }
    })
  }

  return (
    <Card className="mt-4">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>Payments</CardTitle>
        {canRecord && !open && (
          <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
            <Plus className="h-4 w-4" /> Record payment
          </Button>
        )}
      </CardHeader>
      <CardContent>
        {captured.length === 0 && !open && (
          <p className="text-sm text-slate-500">No payments recorded yet.</p>
        )}

        {captured.length > 0 && (
          <ul className="divide-y divide-slate-100 text-sm">
            {captured.map((p) => (
              <li key={p.id} className="flex items-center justify-between py-2">
                <div>
                  <span className="font-medium text-slate-900">
                    {formatINR(p.amount)}
                  </span>{' '}
                  <span className="text-slate-500">
                    · {METHOD_LABELS[p.method] ?? p.method}
                  </span>
                  {p.notes && (
                    <span className="text-slate-400"> · {p.notes}</span>
                  )}
                </div>
                <span className="text-xs text-slate-400">
                  {new Date(p.paidAt).toLocaleDateString('en-IN', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })}
                </span>
              </li>
            ))}
          </ul>
        )}

        {open && (
          <div className="mt-3 grid gap-3 rounded-lg border border-slate-200 p-3 sm:grid-cols-3">
            {error && (
              <div className="sm:col-span-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
                {error}
              </div>
            )}
            <Field label="Amount (₹)">
              <Input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" />
            </Field>
            <Field label="Method">
              <Select value={method} onChange={(e) => setMethod(e.target.value)}>
                <option value="BANK_TRANSFER">Bank transfer</option>
                <option value="UPI">UPI</option>
                <option value="CASH">Cash</option>
                <option value="OTHER">Other</option>
              </Select>
            </Field>
            <Field label="Notes">
              <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ref no. / remarks" />
            </Field>
            <div className="sm:col-span-3 flex gap-2">
              <Button variant="primary" size="sm" onClick={submit} disabled={pending}>
                {pending ? 'Saving…' : 'Save payment'}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setOpen(false)} disabled={pending}>
                Cancel
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
