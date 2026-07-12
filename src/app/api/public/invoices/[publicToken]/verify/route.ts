import { prisma } from '@/lib/prisma'
import { applyCapturedPayment, verifyPaymentSignature } from '@/lib/razorpay'

export const runtime = 'nodejs'

export async function POST(req: Request) {
  let body: {
    razorpay_order_id?: string
    razorpay_payment_id?: string
    razorpay_signature?: string
  }
  try {
    body = await req.json()
  } catch {
    return Response.json({ error: 'Invalid body.' }, { status: 400 })
  }

  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = body
  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return Response.json({ error: 'Missing payment fields.' }, { status: 400 })
  }

  if (
    !verifyPaymentSignature(
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    )
  ) {
    return Response.json({ error: 'Invalid payment signature.' }, { status: 400 })
  }

  const pending = await prisma.payment.findFirst({
    where: { razorpayOrderId: razorpay_order_id },
    select: { amount: true },
  })
  if (!pending) {
    return Response.json({ error: 'Order not found.' }, { status: 404 })
  }

  const res = await applyCapturedPayment({
    razorpayOrderId: razorpay_order_id,
    razorpayPaymentId: razorpay_payment_id,
    amount: pending.amount,
  })
  if (!res.ok) return Response.json({ error: res.error }, { status: 400 })

  return Response.json({ ok: true })
}
