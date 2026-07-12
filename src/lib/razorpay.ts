import crypto from 'crypto'
import Razorpay from 'razorpay'
import { prisma } from '@/lib/prisma'

export function isRazorpayConfigured() {
  const id = process.env.RAZORPAY_KEY_ID
  const secret = process.env.RAZORPAY_KEY_SECRET
  return (
    !!id &&
    !!secret &&
    !id.includes('replace_me') &&
    !secret.includes('replace_me')
  )
}

export function getRazorpay() {
  return new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID!,
    key_secret: process.env.RAZORPAY_KEY_SECRET!,
  })
}

/** HMAC-SHA256 of `${orderId}|${paymentId}` — used for checkout callback verify. */
export function verifyPaymentSignature(
  orderId: string,
  paymentId: string,
  signature: string,
): boolean {
  const expected = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET!)
    .update(`${orderId}|${paymentId}`)
    .digest('hex')
  return timingSafeEqual(expected, signature)
}

/** HMAC-SHA256 of the raw webhook body against the webhook secret. */
export function verifyWebhookSignature(
  rawBody: string,
  signature: string,
): boolean {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET
  if (!secret) return false
  const expected = crypto
    .createHmac('sha256', secret)
    .update(rawBody)
    .digest('hex')
  return timingSafeEqual(expected, signature)
}

function timingSafeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a)
  const bufB = Buffer.from(b)
  if (bufA.length !== bufB.length) return false
  return crypto.timingSafeEqual(bufA, bufB)
}

/**
 * Idempotently record a captured Razorpay payment against an invoice and
 * recompute its paid/due totals and status. Safe to call from both the webhook
 * and the checkout success callback.
 */
export async function applyCapturedPayment(args: {
  razorpayOrderId: string
  razorpayPaymentId: string
  amount: number // paise
}): Promise<{ ok: boolean; error?: string }> {
  const { razorpayOrderId, razorpayPaymentId, amount } = args

  // Already processed this payment id? (unique) -> no-op.
  const existingByPayment = await prisma.payment.findUnique({
    where: { razorpayPaymentId },
    select: { id: true },
  })
  if (existingByPayment) return { ok: true }

  // The pending Payment created at order time links order -> invoice.
  const pending = await prisma.payment.findFirst({
    where: { razorpayOrderId },
    include: { invoice: true },
  })
  if (!pending) {
    return { ok: false, error: 'No matching order found for this payment.' }
  }

  await prisma.$transaction(async (tx) => {
    await tx.payment.update({
      where: { id: pending.id },
      data: {
        status: 'CAPTURED',
        razorpayPaymentId,
        amount,
        paidAt: new Date(),
      },
    })

    const agg = await tx.payment.aggregate({
      where: { invoiceId: pending.invoiceId, status: 'CAPTURED' },
      _sum: { amount: true },
    })
    const amountPaid = agg._sum.amount ?? 0
    const grandTotal = pending.invoice.grandTotal
    const amountDue = Math.max(0, grandTotal - amountPaid)
    const fullyPaid = amountDue <= 0

    await tx.invoice.update({
      where: { id: pending.invoiceId },
      data: {
        amountPaid,
        amountDue,
        status: fullyPaid ? 'PAID' : 'PARTIALLY_PAID',
        paidAt: fullyPaid ? new Date() : null,
      },
    })
  })

  return { ok: true }
}
