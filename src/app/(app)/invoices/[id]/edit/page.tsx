import { notFound, redirect } from 'next/navigation'
import { requireOnboardedBusiness } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { PageHeader } from '@/components/page-header'
import { toRupees } from '@/lib/money'
import { InvoiceBuilder } from '../../invoice-builder'

export default async function EditInvoicePage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const business = await requireOnboardedBusiness()

  const invoice = await prisma.invoice.findFirst({
    where: { id, businessId: business.id },
    include: { lineItems: { orderBy: { createdAt: 'asc' } } },
  })
  if (!invoice) notFound()
  if (invoice.status !== 'DRAFT') redirect(`/invoices/${id}`)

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
      <PageHeader title="Edit invoice" />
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
        initial={{
          id: invoice.id,
          customerId: invoice.customerId,
          issueDate: invoice.issueDate.toISOString().slice(0, 10),
          dueDate: invoice.dueDate.toISOString().slice(0, 10),
          placeOfSupplyStateCode: invoice.placeOfSupplyStateCode,
          notes: invoice.notes ?? '',
          terms: invoice.terms ?? '',
          lineItems: invoice.lineItems.map((l) => ({
            itemId: l.itemId ?? '',
            name: l.name,
            description: l.description ?? '',
            hsnSac: l.hsnSac ?? '',
            quantity: String(l.quantity),
            unit: l.unit,
            unitPrice: String(toRupees(l.unitPrice)),
            discountPct: String(l.discountPct),
            taxRatePct: String(l.taxRatePct),
          })),
        }}
      />
    </div>
  )
}
