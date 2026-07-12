import { PageHeader } from '@/components/page-header'
import { CustomerForm } from '../customer-form'

export default function NewCustomerPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Add customer" />
      <CustomerForm />
    </div>
  )
}
