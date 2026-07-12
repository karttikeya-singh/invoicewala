import { notFound } from 'next/navigation'
import { requireOnboardedBusiness } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { PageHeader } from '@/components/page-header'
import { CustomerForm } from '../customer-form'

export default async function EditCustomerPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const business = await requireOnboardedBusiness()
  const c = await prisma.customer.findFirst({
    where: { id, businessId: business.id },
  })
  if (!c) notFound()

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Edit customer" />
      <CustomerForm
        id={c.id}
        initial={{
          name: c.name,
          email: c.email ?? '',
          phone: c.phone ?? '',
          billingAddressLine1: c.billingAddressLine1 ?? '',
          billingAddressLine2: c.billingAddressLine2 ?? '',
          billingCity: c.billingCity ?? '',
          billingStateCode: c.billingStateCode ?? '',
          billingPincode: c.billingPincode ?? '',
          gstin: c.gstin ?? '',
          notes: c.notes ?? '',
        }}
      />
    </div>
  )
}
