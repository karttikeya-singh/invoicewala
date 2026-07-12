import Link from 'next/link'
import { requireOnboardedBusiness } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { InvoiceBuilder } from '../invoice-builder'

export default async function NewInvoicePage() {
  const business = await requireOnboardedBusiness()
  const [customers, items] = await Promise.all([
    prisma.customer.findMany({
      where: { businessId: business.id },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, billingStateCode: true },
    }),
    prisma.item.findMany({
      where: { businessId: business.id },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        description: true,
        hsnSacCode: true,
        unitPrice: true,
        unit: true,
        taxRatePct: true,
      },
    }),
  ])

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="New invoice" />
      {customers.length === 0 ? (
        <div className="rounded-md bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Add a customer first before creating an invoice.{' '}
          <Link href="/customers/new" className="underline">
            Add customer
          </Link>
        </div>
      ) : (
        <InvoiceBuilder
          customers={customers.map((c) => ({
            id: c.id,
            name: c.name,
            stateCode: c.billingStateCode,
          }))}
          items={items}
          business={{
            stateCode: business.stateCode,
            defaultPaymentTermsDays: business.defaultPaymentTermsDays,
            defaultNotes: business.defaultNotes,
            defaultTerms: business.defaultTerms,
          }}
        />
      )}
    </div>
  )
}
