import { findFullInvoiceByToken, toInvoiceViewData } from '@/lib/invoice-query'
import { renderInvoicePdf, invoicePdfFilename } from '@/lib/pdf/render'

export const runtime = 'nodejs'

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ publicToken: string }> },
) {
  const { publicToken } = await params
  const invoice = await findFullInvoiceByToken(publicToken)
  if (!invoice) {
    return new Response('Invoice not found', { status: 404 })
  }

  const data = toInvoiceViewData(invoice)
  const buffer = await renderInvoicePdf(data)

  return new Response(new Uint8Array(buffer), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="${invoicePdfFilename(data)}"`,
      'Cache-Control': 'no-store',
    },
  })
}
