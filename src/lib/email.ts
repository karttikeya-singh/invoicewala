import { Resend } from 'resend'
import { InvoiceEmail, type InvoiceEmailProps } from '@/emails/invoice-email'

function isConfigured() {
  const key = process.env.RESEND_API_KEY
  return !!key && !key.includes('replace_me') && key.startsWith('re_')
}

export type SendInvoiceEmailArgs = InvoiceEmailProps & {
  to: string
  subject: string
  pdf: Buffer
  pdfFilename: string
}

export async function sendInvoiceEmail(
  args: SendInvoiceEmailArgs,
): Promise<{ ok: boolean; error?: string }> {
  if (!isConfigured()) {
    return {
      ok: false,
      error:
        'Email is not configured. Add RESEND_API_KEY and EMAIL_FROM to your .env to send invoices.',
    }
  }

  const resend = new Resend(process.env.RESEND_API_KEY)
  const from = process.env.EMAIL_FROM ?? 'Invoices <onboarding@resend.dev>'

  const { data, error } = await resend.emails.send({
    from,
    to: args.to,
    subject: args.subject,
    react: InvoiceEmail({
      businessName: args.businessName,
      customerName: args.customerName,
      invoiceNumber: args.invoiceNumber,
      amountDue: args.amountDue,
      dueDate: args.dueDate,
      publicUrl: args.publicUrl,
    }),
    attachments: [{ filename: args.pdfFilename, content: args.pdf }],
  })

  if (error) {
    console.error('[email] resend error', error)
    return { ok: false, error: error.message ?? 'Failed to send email.' }
  }
  console.log('[email] sent invoice email', data?.id)
  return { ok: true }
}
