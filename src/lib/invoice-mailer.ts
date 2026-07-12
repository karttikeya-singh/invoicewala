import { findFullInvoiceById, toInvoiceViewData } from '@/lib/invoice-query'
import { renderInvoicePdf, invoicePdfFilename } from '@/lib/pdf/render'
import { sendInvoiceEmail } from '@/lib/email'
import { formatINR } from '@/lib/money'

/**
 * Render an invoice's PDF and email it to the customer. Shared by the "send"
 * action and the overdue-reminder cron.
 */
export async function mailInvoice(
  businessId: string,
  invoiceId: string,
  opts?: { subject?: string },
): Promise<{ ok: boolean; error?: string }> {
  const invoice = await findFullInvoiceById(invoiceId, businessId)
  if (!invoice) return { ok: false, error: 'Invoice not found.' }
  if (!invoice.customer.email) {
    return {
      ok: false,
      error: 'This customer has no email. Add one on the customer to send.',
    }
  }

  const data = toInvoiceViewData(invoice)
  const pdf = await renderInvoicePdf(data)
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'
  const subject =
    opts?.subject ??
    `Invoice ${invoice.invoiceNumber} from ${invoice.business.tradingName}`

  return sendInvoiceEmail({
    to: invoice.customer.email,
    subject,
    businessName: invoice.business.tradingName,
    customerName: invoice.customer.name,
    invoiceNumber: invoice.invoiceNumber ?? '',
    amountDue: formatINR(invoice.amountDue),
    dueDate: new Date(invoice.dueDate).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }),
    publicUrl: `${appUrl}/i/${invoice.publicToken}`,
    pdf,
    pdfFilename: invoicePdfFilename(data),
  })
}
