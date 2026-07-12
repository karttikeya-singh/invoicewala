import Link from 'next/link'
import { Plus, TrendingUp, AlertTriangle, IndianRupee, FileText } from 'lucide-react'
import { requireOnboardedBusiness } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { StatusBadge } from '@/components/ui/badge'
import { formatINR } from '@/lib/money'

const OPEN_STATUSES = ['SENT', 'VIEWED', 'PARTIALLY_PAID', 'OVERDUE'] as const

function fmtDate(d: Date) {
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
}

export default async function DashboardPage() {
  const business = await requireOnboardedBusiness()
  const now = new Date()
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)

  const [outstanding, overdue, paidThisMonth, billedThisMonth, recent] =
    await Promise.all([
      prisma.invoice.aggregate({
        where: { businessId: business.id, status: { in: [...OPEN_STATUSES] } },
        _sum: { amountDue: true },
      }),
      prisma.invoice.aggregate({
        where: { businessId: business.id, status: 'OVERDUE' },
        _sum: { amountDue: true },
        _count: true,
      }),
      prisma.payment.aggregate({
        where: {
          status: 'CAPTURED',
          paidAt: { gte: monthStart },
          invoice: { businessId: business.id },
        },
        _sum: { amount: true },
      }),
      prisma.invoice.aggregate({
        where: {
          businessId: business.id,
          status: { not: 'DRAFT' },
          issueDate: { gte: monthStart },
        },
        _sum: { grandTotal: true },
      }),
      prisma.invoice.findMany({
        where: { businessId: business.id },
        orderBy: { createdAt: 'desc' },
        take: 6,
        include: { customer: { select: { name: true } } },
      }),
    ])

  const stats = [
    {
      label: 'Outstanding',
      value: formatINR(outstanding._sum.amountDue ?? 0),
      icon: IndianRupee,
      tone: 'text-slate-900',
    },
    {
      label: 'Overdue',
      value: formatINR(overdue._sum.amountDue ?? 0),
      sub: `${overdue._count} invoice${overdue._count === 1 ? '' : 's'}`,
      icon: AlertTriangle,
      tone: 'text-red-600',
    },
    {
      label: 'Collected this month',
      value: formatINR(paidThisMonth._sum.amount ?? 0),
      icon: TrendingUp,
      tone: 'text-green-600',
    },
    {
      label: 'Billed this month',
      value: formatINR(billedThisMonth._sum.grandTotal ?? 0),
      icon: FileText,
      tone: 'text-slate-900',
    },
  ]

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Welcome, {business.tradingName}
          </h1>
          <p className="text-sm text-slate-500">Here&apos;s your overview.</p>
        </div>
        <Link href="/invoices/new">
          <Button variant="primary">
            <Plus className="h-4 w-4" /> New invoice
          </Button>
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.label}>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <p className="text-sm text-slate-500">{s.label}</p>
                <s.icon className="h-4 w-4 text-slate-300" />
              </div>
              <p className={`mt-1 text-2xl font-bold ${s.tone}`}>{s.value}</p>
              {s.sub && <p className="text-xs text-slate-400">{s.sub}</p>}
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="mt-6">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">Recent invoices</h2>
          <Link href="/invoices" className="text-sm text-indigo-600 hover:underline">
            View all
          </Link>
        </div>
        {recent.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
              <p className="text-sm text-slate-500">No invoices yet.</p>
              <Link href="/invoices/new">
                <Button variant="primary">
                  <Plus className="h-4 w-4" /> Create your first invoice
                </Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <div className="divide-y divide-slate-100">
              {recent.map((inv) => (
                <Link
                  key={inv.id}
                  href={`/invoices/${inv.id}`}
                  className="flex items-center justify-between px-4 py-3 hover:bg-slate-50"
                >
                  <div className="flex items-center gap-3">
                    <span className="font-medium text-slate-900">
                      {inv.invoiceNumber ?? 'Draft'}
                    </span>
                    <span className="text-sm text-slate-500">{inv.customer.name}</span>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="text-xs text-slate-400">
                      {fmtDate(inv.issueDate)}
                    </span>
                    <StatusBadge status={inv.status} />
                    <span className="w-24 text-right text-sm font-medium text-slate-900">
                      {formatINR(inv.grandTotal)}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </Card>
        )}
      </div>
    </div>
  )
}
