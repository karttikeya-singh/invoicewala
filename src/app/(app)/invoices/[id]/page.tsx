import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { requireOnboardedBusiness } from '@/lib/auth'
import { findFullInvoiceById, toInvoiceViewData } from '@/lib/invoice-query'
import { InvoiceView } from '@/components/invoice-view'
import { InvoiceActions } from '../invoice-actions'
import { PaymentsPanel } from '../payments-panel'

export default async function InvoiceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const business = await requireOnboardedBusiness()
  const invoice = await findFullInvoiceById(id, business.id)
  if (!invoice) notFound()

  const data = toInvoiceViewData(invoice)

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex items-center justify-between">
        <Link
          href="/invoices"
          className="flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" /> Invoices
        </Link>
        <InvoiceActions
          id={invoice.id}
          status={invoice.status}
          publicToken={invoice.publicToken}
        />
      </div>
      <InvoiceView data={data} />

      <PaymentsPanel
        invoiceId={invoice.id}
        status={invoice.status}
        amountDue={invoice.amountDue}
        payments={invoice.payments.map((p) => ({
          id: p.id,
          amount: p.amount,
          method: p.method,
          status: p.status,
          paidAt: p.paidAt.toISOString(),
          notes: p.notes,
        }))}
      />
    </div>
  )
}
