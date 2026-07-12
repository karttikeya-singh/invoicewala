'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Trash2 } from 'lucide-react'
import { deleteCustomer } from './actions'

export function DeleteCustomerButton({ id }: { id: string }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()

  function onClick() {
    if (!confirm('Delete this customer? This cannot be undone.')) return
    startTransition(async () => {
      const res = await deleteCustomer(id)
      if (!res.ok) alert(res.error ?? 'Could not delete.')
      else router.refresh()
    })
  }

  return (
    <button
      onClick={onClick}
      disabled={pending}
      className="text-slate-400 hover:text-red-600 disabled:opacity-50"
      title="Delete"
    >
      <Trash2 className="h-4 w-4" />
    </button>
  )
}
