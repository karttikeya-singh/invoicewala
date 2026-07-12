import Link from 'next/link'
import { Plus, Pencil } from 'lucide-react'
import { requireOnboardedBusiness } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { PageHeader } from '@/components/page-header'
import { formatINR } from '@/lib/money'
import { DeleteItemButton } from './delete-item-button'

export default async function ItemsPage() {
  const business = await requireOnboardedBusiness()
  const items = await prisma.item.findMany({
    where: { businessId: business.id },
    orderBy: { createdAt: 'desc' },
  })

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Items"
        description="Your catalog of goods and services."
        action={
          <Link href="/items/new">
            <Button variant="primary">
              <Plus className="h-4 w-4" /> Add item
            </Button>
          </Link>
        }
      />

      {items.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <p className="text-sm text-slate-500">No items yet.</p>
            <Link href="/items/new">
              <Button variant="primary">
                <Plus className="h-4 w-4" /> Add your first item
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
                  <th className="px-4 py-3 font-medium">HSN/SAC</th>
                  <th className="px-4 py-3 font-medium">GST</th>
                  <th className="px-4 py-3 font-medium text-right">Unit price</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {items.map((it) => (
                  <tr key={it.id} className="border-b border-slate-100 last:border-0">
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{it.name}</div>
                      <div className="text-xs text-slate-400">
                        {it.isService ? 'Service' : 'Goods'} · per {it.unit}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-500">{it.hsnSacCode || '—'}</td>
                    <td className="px-4 py-3 text-slate-500">{it.taxRatePct}%</td>
                    <td className="px-4 py-3 text-right font-medium text-slate-900">
                      {formatINR(it.unitPrice)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-3">
                        <Link
                          href={`/items/${it.id}`}
                          className="text-slate-400 hover:text-indigo-600"
                          title="Edit"
                        >
                          <Pencil className="h-4 w-4" />
                        </Link>
                        <DeleteItemButton id={it.id} />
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
