import { notFound } from 'next/navigation'
import { requireOnboardedBusiness } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { PageHeader } from '@/components/page-header'
import { toRupees } from '@/lib/money'
import { ItemForm } from '../item-form'

export default async function EditItemPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const business = await requireOnboardedBusiness()
  const it = await prisma.item.findFirst({
    where: { id, businessId: business.id },
  })
  if (!it) notFound()

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Edit item" />
      <ItemForm
        id={it.id}
        initial={{
          name: it.name,
          description: it.description ?? '',
          hsnSacCode: it.hsnSacCode ?? '',
          unitPrice: String(toRupees(it.unitPrice)),
          unit: it.unit,
          taxRatePct: String(it.taxRatePct),
          isService: it.isService ? 'true' : 'false',
        }}
      />
    </div>
  )
}
