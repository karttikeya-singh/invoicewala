'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import {
  Pencil,
  Send,
  Trash2,
  Download,
  Link as LinkIcon,
  Check,
  Copy,
  Ban,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  finalizeInvoice,
  deleteInvoice,
  sendInvoice,
  voidInvoice,
  duplicateInvoice,
} from './actions'

export function InvoiceActions({
  id,
  status,
  publicToken,
}: {
  id: string
  status: string
  publicToken: string
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [copied, setCopied] = useState(false)
  const isDraft = status === 'DRAFT'
  const isVoid = status === 'VOID'
  const isPaid = status === 'PAID'
  const canVoid = !isDraft && !isVoid && !isPaid

  function run(fn: () => Promise<{ ok: boolean; error?: string }>) {
    startTransition(async () => {
      const res = await fn()
      if (!res.ok) alert(res.error ?? 'Something went wrong.')
      else router.refresh()
    })
  }

  function duplicate() {
    startTransition(async () => {
      const res = await duplicateInvoice(id)
      if (!res.ok || !res.data) alert(res.error ?? 'Could not duplicate.')
      else {
        router.push(`/invoices/${res.data.id}/edit`)
        router.refresh()
      }
    })
  }

  function copyLink() {
    const url = `${window.location.origin}/i/${publicToken}`
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    })
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {!isVoid && (
        <Button variant="primary" onClick={() => run(() => sendInvoice(id))} disabled={pending}>
          <Send className="h-4 w-4" /> {isDraft ? 'Finalize & send' : 'Resend'}
        </Button>
      )}

      {isDraft && (
        <>
          <Button variant="outline" onClick={() => run(() => finalizeInvoice(id))} disabled={pending}>
            Finalize only
          </Button>
          <Link href={`/invoices/${id}/edit`}>
            <Button variant="outline">
              <Pencil className="h-4 w-4" /> Edit
            </Button>
          </Link>
          <Button variant="ghost" onClick={() => run(() => deleteInvoice(id))} disabled={pending}>
            <Trash2 className="h-4 w-4" /> Delete
          </Button>
        </>
      )}

      {!isDraft && (
        <>
          <a href={`/i/${publicToken}/pdf`} target="_blank" rel="noreferrer">
            <Button variant="outline">
              <Download className="h-4 w-4" /> PDF
            </Button>
          </a>
          <Button variant="outline" onClick={copyLink}>
            {copied ? <Check className="h-4 w-4" /> : <LinkIcon className="h-4 w-4" />}
            {copied ? 'Copied' : 'Copy link'}
          </Button>
        </>
      )}

      <Button variant="ghost" onClick={duplicate} disabled={pending}>
        <Copy className="h-4 w-4" /> Duplicate
      </Button>

      {canVoid && (
        <Button
          variant="ghost"
          onClick={() => {
            if (confirm('Void this invoice? It can no longer be paid.')) {
              run(() => voidInvoice(id))
            }
          }}
          disabled={pending}
        >
          <Ban className="h-4 w-4" /> Void
        </Button>
      )}
    </div>
  )
}
