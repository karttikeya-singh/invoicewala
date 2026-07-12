import { PageHeader } from '@/components/page-header'
import { ItemForm } from '../item-form'

export default function NewItemPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Add item" />
      <ItemForm />
    </div>
  )
}
