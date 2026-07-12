import { applyCapturedPayment, verifyWebhookSignature } from '@/lib/razorpay'

export const runtime = 'nodejs'

export async function POST(req: Request) {
  const rawBody = await req.text()
  const signature = req.headers.get('x-razorpay-signature') ?? ''

  if (!verifyWebhookSignature(rawBody, signature)) {
    return Response.json({ error: 'Invalid signature.' }, { status: 400 })
  }

  let event: {
    event?: string
    payload?: {
      payment?: {
        entity?: { id?: string; order_id?: string; amount?: number }
      }
    }
  }
  try {
    event = JSON.parse(rawBody)
  } catch {
    return Response.json({ error: 'Invalid JSON.' }, { status: 400 })
  }

  if (event.event === 'payment.captured') {
    const p = event.payload?.payment?.entity
    if (p?.order_id && p.id && typeof p.amount === 'number') {
      const res = await applyCapturedPayment({
        razorpayOrderId: p.order_id,
        razorpayPaymentId: p.id,
        amount: p.amount,
      })
      if (!res.ok) {
        // Log but still 200 so Razorpay doesn't hammer retries for unmatched orders.
        console.warn('[razorpay webhook] unhandled', res.error)
      }
    }
  }

  return Response.json({ received: true })
}
