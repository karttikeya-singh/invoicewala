import { formatINR } from '@/lib/money'
import { STATE_NAME_BY_CODE } from '@/lib/india'
import { StatusBadge } from '@/components/ui/badge'

export type InvoiceViewData = {
  business: {
    tradingName: string
    legalName: string
    gstin: string | null
    pan: string | null
    addressLine1: string
    addressLine2: string | null
    city: string
    state: string
    pincode: string
    contactEmail: string
    contactPhone: string | null
    logoUrl: string | null
  }
  bank: {
    accountHolderName: string
    accountNumber: string
    ifsc: string
    bankName: string
    branch: string | null
    upiVpa: string | null
  } | null
  customer: {
    name: string
    email: string | null
    phone: string | null
    billingAddressLine1: string | null
    billingAddressLine2: string | null
    billingCity: string | null
    billingStateCode: string | null
    billingPincode: string | null
    gstin: string | null
  }
  invoice: {
    invoiceNumber: string | null
    status: string
    issueDate: string
    dueDate: string
    placeOfSupplyStateCode: string
    subtotal: number
    discountTotal: number
    cgstTotal: number
    sgstTotal: number
    igstTotal: number
    taxTotal: number
    grandTotal: number
    amountPaid: number
    amountDue: number
    notes: string | null
    terms: string | null
  }
  lineItems: {
    id: string
    name: string
    description: string | null
    hsnSac: string | null
    quantity: number
    unit: string
    unitPrice: number
    discountPct: number
    taxRatePct: number
    lineSubtotal: number
    cgst: number
    sgst: number
    igst: number
    lineTotal: number
  }[]
}

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

export function InvoiceView({ data }: { data: InvoiceViewData }) {
  const { business, bank, customer, invoice, lineItems } = data
  const intraState = invoice.cgstTotal > 0 || invoice.sgstTotal > 0

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-8 text-sm text-slate-800">
      {/* Header */}
      <div className="flex items-start justify-between gap-6">
        <div>
          {business.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={business.logoUrl} alt={business.tradingName} className="mb-2 h-12" />
          ) : (
            <div className="text-lg font-bold text-slate-900">{business.tradingName}</div>
          )}
          <div className="text-xs text-slate-500">
            <div>{business.legalName}</div>
            <div>{business.addressLine1}</div>
            {business.addressLine2 && <div>{business.addressLine2}</div>}
            <div>
              {business.city}, {business.state} {business.pincode}
            </div>
            {business.gstin && <div>GSTIN: {business.gstin}</div>}
            {business.pan && <div>PAN: {business.pan}</div>}
            <div>{business.contactEmail}</div>
            {business.contactPhone && <div>{business.contactPhone}</div>}
          </div>
        </div>
        <div className="text-right">
          <div className="text-xl font-bold tracking-tight text-slate-900">TAX INVOICE</div>
          <div className="mt-1 text-sm font-medium text-slate-700">
            {invoice.invoiceNumber ?? 'DRAFT'}
          </div>
          <div className="mt-2">
            <StatusBadge status={invoice.status} />
          </div>
          <div className="mt-3 text-xs text-slate-500">
            <div>Issue: {fmtDate(invoice.issueDate)}</div>
            <div>Due: {fmtDate(invoice.dueDate)}</div>
          </div>
        </div>
      </div>

      {/* Bill to */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div>
          <div className="mb-1 text-xs font-semibold uppercase text-slate-400">Bill to</div>
          <div className="font-medium text-slate-900">{customer.name}</div>
          <div className="text-xs text-slate-500">
            {customer.billingAddressLine1 && <div>{customer.billingAddressLine1}</div>}
            {customer.billingAddressLine2 && <div>{customer.billingAddressLine2}</div>}
            {(customer.billingCity || customer.billingStateCode) && (
              <div>
                {customer.billingCity}
                {customer.billingCity && customer.billingStateCode ? ', ' : ''}
                {customer.billingStateCode
                  ? STATE_NAME_BY_CODE[customer.billingStateCode]
                  : ''}{' '}
                {customer.billingPincode}
              </div>
            )}
            {customer.gstin && <div>GSTIN: {customer.gstin}</div>}
            {customer.email && <div>{customer.email}</div>}
            {customer.phone && <div>{customer.phone}</div>}
          </div>
        </div>
        <div className="sm:text-right">
          <div className="mb-1 text-xs font-semibold uppercase text-slate-400">
            Place of supply
          </div>
          <div className="text-slate-700">
            {STATE_NAME_BY_CODE[invoice.placeOfSupplyStateCode] ??
              invoice.placeOfSupplyStateCode}
          </div>
        </div>
      </div>

      {/* Line items */}
      <div className="mt-6 overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-y border-slate-200 text-left text-slate-500">
              <th className="py-2 pr-2 font-medium">#</th>
              <th className="py-2 pr-2 font-medium">Item</th>
              <th className="py-2 pr-2 font-medium">HSN/SAC</th>
              <th className="py-2 pr-2 text-right font-medium">Qty</th>
              <th className="py-2 pr-2 text-right font-medium">Rate</th>
              <th className="py-2 pr-2 text-right font-medium">Taxable</th>
              <th className="py-2 pr-2 text-right font-medium">GST</th>
              <th className="py-2 text-right font-medium">Amount</th>
            </tr>
          </thead>
          <tbody>
            {lineItems.map((l, i) => (
              <tr key={l.id} className="border-b border-slate-100 align-top">
                <td className="py-2 pr-2 text-slate-400">{i + 1}</td>
                <td className="py-2 pr-2">
                  <div className="font-medium text-slate-900">{l.name}</div>
                  {l.description && (
                    <div className="text-slate-400">{l.description}</div>
                  )}
                </td>
                <td className="py-2 pr-2 text-slate-500">{l.hsnSac || '—'}</td>
                <td className="py-2 pr-2 text-right">
                  {l.quantity} {l.unit}
                </td>
                <td className="py-2 pr-2 text-right">{formatINR(l.unitPrice)}</td>
                <td className="py-2 pr-2 text-right">{formatINR(l.lineSubtotal)}</td>
                <td className="py-2 pr-2 text-right">
                  {l.taxRatePct}%
                  <div className="text-slate-400">
                    {formatINR(l.cgst + l.sgst + l.igst)}
                  </div>
                </td>
                <td className="py-2 text-right font-medium text-slate-900">
                  {formatINR(l.lineTotal)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Totals */}
      <div className="mt-4 flex justify-end">
        <dl className="w-full max-w-xs space-y-1 text-sm">
          <Line label="Subtotal (taxable)" value={formatINR(invoice.subtotal)} />
          {invoice.discountTotal > 0 && (
            <Line label="Discount" value={`− ${formatINR(invoice.discountTotal)}`} />
          )}
          {intraState ? (
            <>
              <Line label="CGST" value={formatINR(invoice.cgstTotal)} />
              <Line label="SGST" value={formatINR(invoice.sgstTotal)} />
            </>
          ) : (
            <Line label="IGST" value={formatINR(invoice.igstTotal)} />
          )}
          <div className="border-t border-slate-200 pt-1">
            <Line label="Grand total" value={formatINR(invoice.grandTotal)} strong />
          </div>
          {invoice.amountPaid > 0 && (
            <>
              <Line label="Paid" value={`− ${formatINR(invoice.amountPaid)}`} />
              <Line label="Amount due" value={formatINR(invoice.amountDue)} strong />
            </>
          )}
        </dl>
      </div>

      {/* Bank + notes */}
      <div className="mt-6 grid gap-4 border-t border-slate-200 pt-4 sm:grid-cols-2">
        {bank && (
          <div>
            <div className="mb-1 text-xs font-semibold uppercase text-slate-400">
              Payment details
            </div>
            <div className="text-xs text-slate-600">
              <div>A/c name: {bank.accountHolderName}</div>
              <div>A/c no: {bank.accountNumber}</div>
              <div>IFSC: {bank.ifsc}</div>
              <div>
                Bank: {bank.bankName}
                {bank.branch ? `, ${bank.branch}` : ''}
              </div>
              {bank.upiVpa && <div>UPI: {bank.upiVpa}</div>}
            </div>
          </div>
        )}
        <div>
          {invoice.notes && (
            <div className="mb-2">
              <div className="text-xs font-semibold uppercase text-slate-400">Notes</div>
              <div className="whitespace-pre-line text-xs text-slate-600">
                {invoice.notes}
              </div>
            </div>
          )}
          {invoice.terms && (
            <div>
              <div className="text-xs font-semibold uppercase text-slate-400">
                Terms
              </div>
              <div className="whitespace-pre-line text-xs text-slate-600">
                {invoice.terms}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function Line({
  label,
  value,
  strong,
}: {
  label: string
  value: string
  strong?: boolean
}) {
  return (
    <div className="flex items-center justify-between">
      <dt className={strong ? 'font-semibold text-slate-900' : 'text-slate-500'}>
        {label}
      </dt>
      <dd className={strong ? 'font-bold text-slate-900' : 'text-slate-700'}>
        {value}
      </dd>
    </div>
  )
}
