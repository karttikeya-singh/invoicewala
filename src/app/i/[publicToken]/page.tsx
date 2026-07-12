import { notFound } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { findFullInvoiceByToken, toInvoiceViewData } from '@/lib/invoice-query'
import { InvoiceView } from '@/components/invoice-view'
import { formatINR } from '@/lib/money'
import { PublicInvoiceActions } from './public-actions'

export const dynamic = 'force-dynamic'

export default async function PublicInvoicePage({
  params,
}: {
  params: Promise<{ publicToken: string }>
}) {
  const { publicToken } = await params
  const invoice = await findFullInvoiceByToken(publicToken)
  if (!invoice) notFound()

  // Track first view.
  if (invoice.status === 'SENT' && !invoice.viewedAt) {
    await prisma.invoice.update({
      where: { id: invoice.id },
      data: { status: 'VIEWED', viewedAt: new Date() },
    })
    invoice.status = 'VIEWED'
  }

  const data = toInvoiceViewData(invoice)
  const isPayable =
    invoice.amountDue > 0 &&
    invoice.status !== 'VOID' &&
    invoice.status !== 'DRAFT'

  return (
    <main className="min-h-screen bg-slate-100 py-8">
      <div className="mx-auto max-w-3xl px-4">
        <div className="mb-4 flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <div className="text-lg font-bold tracking-tight">
              Invoice<span className="text-indigo-600">Wala</span>
            </div>
            <p className="text-sm text-slate-500">
              {data.invoice.invoiceNumber ?? 'Draft'} ·{' '}
              {invoice.amountDue > 0
                ? `${formatINR(invoice.amountDue)} due`
                : 'Fully paid'}
            </p>
          </div>
          <PublicInvoiceActions
            publicToken={publicToken}
            amountDue={invoice.amountDue}
            amountDueLabel={formatINR(invoice.amountDue)}
            isPayable={isPayable}
            businessName={data.business.tradingName}
            invoiceNumber={data.invoice.invoiceNumber ?? ''}
          />
        </div>

        <InvoiceView data={data} />

        <p className="mt-4 text-center text-xs text-slate-400">
          Powered by InvoiceWala
        </p>
      </div>
    </main>
  )
}
