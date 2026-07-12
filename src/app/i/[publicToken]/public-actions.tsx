'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Download, CreditCard } from 'lucide-react'
import { Button } from '@/components/ui/button'

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void }
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) return resolve(true)
    const script = document.createElement('script')
    script.src = 'https://checkout.razorpay.com/v1/checkout.js'
    script.onload = () => resolve(true)
    script.onerror = () => resolve(false)
    document.body.appendChild(script)
  })
}

export function PublicInvoiceActions({
  publicToken,
  amountDueLabel,
  isPayable,
}: {
  publicToken: string
  amountDue: number
  amountDueLabel: string
  isPayable: boolean
  businessName: string
  invoiceNumber: string
}) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)

  async function pay() {
    setLoading(true)
    try {
      const ok = await loadRazorpayScript()
      if (!ok || !window.Razorpay) {
        alert('Could not load the payment gateway. Please try again.')
        return
      }

      const orderRes = await fetch(`/api/public/invoices/${publicToken}/order`, {
        method: 'POST',
      })
      const order = await orderRes.json()
      if (!orderRes.ok) {
        alert(order.error ?? 'Could not start payment.')
        return
      }

      const rzp = new window.Razorpay({
        key: order.keyId,
        order_id: order.orderId,
        amount: order.amount,
        currency: order.currency,
        name: order.businessName,
        description: `Invoice ${order.invoiceNumber ?? ''}`.trim(),
        prefill: order.prefill,
        theme: { color: '#4f46e5' },
        handler: async (response: {
          razorpay_order_id: string
          razorpay_payment_id: string
          razorpay_signature: string
        }) => {
          const verifyRes = await fetch(
            `/api/public/invoices/${publicToken}/verify`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(response),
            },
          )
          if (verifyRes.ok) {
            router.refresh()
          } else {
            alert(
              'Payment received — it may take a moment to reflect. Please refresh shortly.',
            )
          }
        },
      })
      rzp.open()
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex items-center gap-2">
      <a href={`/i/${publicToken}/pdf`} target="_blank" rel="noreferrer">
        <Button variant="outline">
          <Download className="h-4 w-4" /> Download PDF
        </Button>
      </a>
      {isPayable && (
        <Button variant="primary" onClick={pay} disabled={loading}>
          <CreditCard className="h-4 w-4" />
          {loading ? 'Starting…' : `Pay ${amountDueLabel}`}
        </Button>
      )}
    </div>
  )
}
