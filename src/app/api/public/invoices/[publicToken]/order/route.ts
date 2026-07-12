import { prisma } from '@/lib/prisma'
import { getRazorpay, isRazorpayConfigured } from '@/lib/razorpay'

export const runtime = 'nodejs'

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ publicToken: string }> },
) {
  const { publicToken } = await params

  if (!isRazorpayConfigured()) {
    return Response.json(
      { error: 'Online payments are not configured for this business.' },
      { status: 400 },
    )
  }

  const invoice = await prisma.invoice.findUnique({
    where: { publicToken },
    include: {
      customer: { select: { name: true, email: true, phone: true } },
      business: { select: { tradingName: true } },
    },
  })
  if (!invoice) {
    return Response.json({ error: 'Invoice not found.' }, { status: 404 })
  }
  if (
    invoice.status === 'DRAFT' ||
    invoice.status === 'VOID' ||
    invoice.amountDue <= 0
  ) {
    return Response.json({ error: 'This invoice is not payable.' }, { status: 400 })
  }

  try {
    const rzp = getRazorpay()
    const order = await rzp.orders.create({
      amount: invoice.amountDue, // paise
      currency: invoice.currency || 'INR',
      receipt: invoice.id,
      notes: { invoiceId: invoice.id, publicToken },
    })

    // Pending Payment row links the Razorpay order back to this invoice.
    await prisma.payment.create({
      data: {
        invoiceId: invoice.id,
        amount: invoice.amountDue,
        method: 'RAZORPAY',
        status: 'PENDING',
        razorpayOrderId: order.id,
      },
    })

    return Response.json({
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId: process.env.RAZORPAY_KEY_ID,
      businessName: invoice.business.tradingName,
      invoiceNumber: invoice.invoiceNumber,
      prefill: {
        name: invoice.customer.name,
        email: invoice.customer.email ?? '',
        contact: invoice.customer.phone ?? '',
      },
    })
  } catch (err) {
    console.error('[razorpay order] failed', err)
    return Response.json({ error: 'Could not start payment.' }, { status: 500 })
  }
}
