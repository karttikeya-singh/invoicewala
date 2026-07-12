import Link from 'next/link'
import { Plus } from 'lucide-react'
import { requireOnboardedBusiness } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { StatusBadge } from '@/components/ui/badge'
import { PageHeader } from '@/components/page-header'
import { formatINR } from '@/lib/money'
import { cn } from '@/lib/utils'
import type { InvoiceStatus } from '@/generated/prisma/enums'

const FILTERS: { key: string; label: string; status?: InvoiceStatus }[] = [
  { key: 'all', label: 'All' },
  { key: 'draft', label: 'Draft', status: 'DRAFT' },
  { key: 'sent', label: 'Sent', status: 'SENT' },
  { key: 'paid', label: 'Paid', status: 'PAID' },
  { key: 'overdue', label: 'Overdue', status: 'OVERDUE' },
]

function fmtDate(d: Date) {
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' })
}

export default async function InvoicesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>
}) {
  const business = await requireOnboardedBusiness()
  const { status: filterKey = 'all' } = await searchParams
  const filter = FILTERS.find((f) => f.key === filterKey) ?? FILTERS[0]

  const invoices = await prisma.invoice.findMany({
    where: {
      businessId: business.id,
      ...(filter.status ? { status: filter.status } : {}),
    },
    orderBy: { createdAt: 'desc' },
    include: { customer: { select: { name: true } } },
  })

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Invoices"
        action={
          <Link href="/invoices/new">
            <Button variant="primary">
              <Plus className="h-4 w-4" /> New invoice
            </Button>
          </Link>
        }
      />

      <div className="mb-4 flex gap-2">
        {FILTERS.map((f) => (
          <Link
            key={f.key}
            href={f.key === 'all' ? '/invoices' : `/invoices?status=${f.key}`}
            className={cn(
              'rounded-full px-3 py-1 text-sm font-medium',
              f.key === filter.key
                ? 'bg-indigo-600 text-white'
                : 'bg-white text-slate-600 hover:bg-slate-100',
            )}
          >
            {f.label}
          </Link>
        ))}
      </div>

      {invoices.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <p className="text-sm text-slate-500">No invoices here yet.</p>
            <Link href="/invoices/new">
              <Button variant="primary">
                <Plus className="h-4 w-4" /> Create an invoice
              </Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs uppercase text-slate-500">
                  <th className="px-4 py-3 font-medium">Number</th>
                  <th className="px-4 py-3 font-medium">Customer</th>
                  <th className="px-4 py-3 font-medium">Issue</th>
                  <th className="px-4 py-3 font-medium">Due</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Total</th>
                  <th className="px-4 py-3 text-right font-medium">Due</th>
                </tr>
              </thead>
              <tbody>
                {invoices.map((inv) => (
                  <tr key={inv.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <Link href={`/invoices/${inv.id}`} className="font-medium text-indigo-600 hover:underline">
                        {inv.invoiceNumber ?? 'Draft'}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{inv.customer.name}</td>
                    <td className="px-4 py-3 text-slate-500">{fmtDate(inv.issueDate)}</td>
                    <td className="px-4 py-3 text-slate-500">{fmtDate(inv.dueDate)}</td>
                    <td className="px-4 py-3"><StatusBadge status={inv.status} /></td>
                    <td className="px-4 py-3 text-right font-medium text-slate-900">
                      {formatINR(inv.grandTotal)}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-700">
                      {formatINR(inv.amountDue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  )
}
