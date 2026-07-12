import Link from 'next/link'
import { Plus, Pencil } from 'lucide-react'
import { requireOnboardedBusiness } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { PageHeader } from '@/components/page-header'
import { DeleteCustomerButton } from './delete-customer-button'

export default async function CustomersPage() {
  const business = await requireOnboardedBusiness()
  const customers = await prisma.customer.findMany({
    where: { businessId: business.id },
    orderBy: { createdAt: 'desc' },
    include: { _count: { select: { invoices: true } } },
  })

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Customers"
        description="People and businesses you invoice."
        action={
          <Link href="/customers/new">
            <Button variant="primary">
              <Plus className="h-4 w-4" /> Add customer
            </Button>
          </Link>
        }
      />

      {customers.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <p className="text-sm text-slate-500">No customers yet.</p>
            <Link href="/customers/new">
              <Button variant="primary">
                <Plus className="h-4 w-4" /> Add your first customer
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
                  <th className="px-4 py-3 font-medium">Name</th>
                  <th className="px-4 py-3 font-medium">Contact</th>
                  <th className="px-4 py-3 font-medium">GSTIN</th>
                  <th className="px-4 py-3 font-medium">Invoices</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {customers.map((c) => (
                  <tr key={c.id} className="border-b border-slate-100 last:border-0">
                    <td className="px-4 py-3 font-medium text-slate-900">{c.name}</td>
                    <td className="px-4 py-3 text-slate-500">
                      {c.email || c.phone || '—'}
                    </td>
                    <td className="px-4 py-3 text-slate-500">{c.gstin || '—'}</td>
                    <td className="px-4 py-3 text-slate-500">{c._count.invoices}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-3">
                        <Link
                          href={`/customers/${c.id}`}
                          className="text-slate-400 hover:text-indigo-600"
                          title="Edit"
                        >
                          <Pencil className="h-4 w-4" />
                        </Link>
                        <DeleteCustomerButton id={c.id} />
                      </div>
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
