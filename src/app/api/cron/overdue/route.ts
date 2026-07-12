import { prisma } from '@/lib/prisma'
import { mailInvoice } from '@/lib/invoice-mailer'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const OPEN_STATUSES = ['SENT', 'VIEWED', 'PARTIALLY_PAID'] as const

export async function GET(req: Request) {
  // Vercel Cron sends `Authorization: Bearer $CRON_SECRET`.
  const secret = process.env.CRON_SECRET
  if (secret && !secret.includes('replace_me')) {
    if (req.headers.get('authorization') !== `Bearer ${secret}`) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 })
    }
  }

  const startOfToday = new Date()
  startOfToday.setHours(0, 0, 0, 0)

  // Find invoices whose due date has passed and are still open.
  const dueInvoices = await prisma.invoice.findMany({
    where: {
      status: { in: [...OPEN_STATUSES] },
      dueDate: { lt: startOfToday },
    },
    select: { id: true, businessId: true },
  })

  if (dueInvoices.length === 0) {
    return Response.json({ flipped: 0, remindersSent: 0 })
  }

  await prisma.invoice.updateMany({
    where: { id: { in: dueInvoices.map((i) => i.id) } },
    data: { status: 'OVERDUE' },
  })

  // Send a reminder for each newly-overdue invoice (best-effort).
  let remindersSent = 0
  for (const inv of dueInvoices) {
    try {
      const res = await mailInvoice(inv.businessId, inv.id, {
        subject: 'Payment reminder: your invoice is overdue',
      })
      if (res.ok) remindersSent++
    } catch (err) {
      console.error('[cron/overdue] reminder failed', inv.id, err)
    }
  }

  return Response.json({ flipped: dueInvoices.length, remindersSent })
}
