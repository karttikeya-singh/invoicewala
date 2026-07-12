import { renderToBuffer, type DocumentProps } from '@react-pdf/renderer'
import { createElement, type ReactElement } from 'react'
import type { InvoiceViewData } from '@/components/invoice-view'
import { InvoicePdf } from './invoice-pdf'

/** Render an invoice to a PDF Buffer (Node runtime only). */
export async function renderInvoicePdf(data: InvoiceViewData): Promise<Buffer> {
  // InvoicePdf renders a <Document> at runtime; cast to satisfy react-pdf's
  // stricter top-level element typing.
  const element = createElement(InvoicePdf, { data }) as unknown as ReactElement<DocumentProps>
  return renderToBuffer(element)
}

export function invoicePdfFilename(data: InvoiceViewData): string {
  const num = data.invoice.invoiceNumber ?? 'draft'
  return `invoice-${num}.pdf`.replace(/[^a-zA-Z0-9.\-]/g, '-')
}
