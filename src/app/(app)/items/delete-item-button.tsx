'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Trash2 } from 'lucide-react'
import { deleteItem } from './actions'

export function DeleteItemButton({ id }: { id: string }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()

  function onClick() {
    if (!confirm('Delete this item?')) return
    startTransition(async () => {
      const res = await deleteItem(id)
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
