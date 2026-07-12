import {
  Document,
  Page,
  View,
  Text,
  StyleSheet,
} from '@react-pdf/renderer'
import type { InvoiceViewData } from '@/components/invoice-view'
import { formatRupeeNumber } from '@/lib/money'
import { STATE_NAME_BY_CODE } from '@/lib/india'

// Built-in Helvetica is used (no custom font fetch). Amounts are prefixed with
// "Rs." because Helvetica lacks the ₹ glyph.
const money = (paise: number) => `Rs. ${formatRupeeNumber(paise)}`
const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })

const s = StyleSheet.create({
  page: { padding: 36, fontSize: 9, color: '#1e293b', fontFamily: 'Helvetica' },
  row: { flexDirection: 'row' },
  between: { flexDirection: 'row', justifyContent: 'space-between' },
  bold: { fontFamily: 'Helvetica-Bold' },
  muted: { color: '#64748b' },
  title: { fontSize: 18, fontFamily: 'Helvetica-Bold' },
  h: { fontSize: 12, fontFamily: 'Helvetica-Bold', color: '#0f172a' },
  label: { fontSize: 8, color: '#94a3b8', textTransform: 'uppercase', marginBottom: 3 },
  section: { marginTop: 16 },
  tableHead: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#e2e8f0',
    paddingVertical: 5,
    color: '#64748b',
  },
  tableRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderColor: '#f1f5f9',
    paddingVertical: 5,
  },
  cSno: { width: '5%' },
  cItem: { width: '33%' },
  cHsn: { width: '12%' },
  cQty: { width: '10%', textAlign: 'right' },
  cRate: { width: '13%', textAlign: 'right' },
  cTax: { width: '12%', textAlign: 'right' },
  cAmt: { width: '15%', textAlign: 'right' },
  totalsWrap: { marginTop: 10, flexDirection: 'row', justifyContent: 'flex-end' },
  totals: { width: '45%' },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 2 },
  grandRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
    borderTopWidth: 1,
    borderColor: '#e2e8f0',
    marginTop: 2,
  },
  payBox: {
    marginTop: 18,
    borderTopWidth: 1,
    borderColor: '#e2e8f0',
    paddingTop: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  half: { width: '48%' },
})

export function InvoicePdf({ data }: { data: InvoiceViewData }) {
  const { business, bank, customer, invoice, lineItems } = data
  const intraState = invoice.cgstTotal > 0 || invoice.sgstTotal > 0

  return (
    <Document>
      <Page size="A4" style={s.page}>
        {/* Header */}
        <View style={s.between}>
          <View style={{ width: '55%' }}>
            <Text style={s.h}>{business.tradingName}</Text>
            <Text style={s.muted}>{business.legalName}</Text>
            <Text style={s.muted}>{business.addressLine1}</Text>
            {business.addressLine2 ? (
              <Text style={s.muted}>{business.addressLine2}</Text>
            ) : null}
            <Text style={s.muted}>
              {business.city}, {business.state} {business.pincode}
            </Text>
            {business.gstin ? <Text style={s.muted}>GSTIN: {business.gstin}</Text> : null}
            {business.pan ? <Text style={s.muted}>PAN: {business.pan}</Text> : null}
            <Text style={s.muted}>{business.contactEmail}</Text>
            {business.contactPhone ? (
              <Text style={s.muted}>{business.contactPhone}</Text>
            ) : null}
          </View>
          <View style={{ width: '40%', alignItems: 'flex-end' }}>
            <Text style={s.title}>TAX INVOICE</Text>
            <Text style={[s.bold, { marginTop: 2 }]}>
              {invoice.invoiceNumber ?? 'DRAFT'}
            </Text>
            <Text style={[s.muted, { marginTop: 6 }]}>
              Issue: {fmtDate(invoice.issueDate)}
            </Text>
            <Text style={s.muted}>Due: {fmtDate(invoice.dueDate)}</Text>
          </View>
        </View>

        {/* Bill to */}
        <View style={[s.between, s.section]}>
          <View style={s.half}>
            <Text style={s.label}>Bill To</Text>
            <Text style={s.bold}>{customer.name}</Text>
            {customer.billingAddressLine1 ? (
              <Text style={s.muted}>{customer.billingAddressLine1}</Text>
            ) : null}
            {customer.billingAddressLine2 ? (
              <Text style={s.muted}>{customer.billingAddressLine2}</Text>
            ) : null}
            {customer.billingCity || customer.billingStateCode ? (
              <Text style={s.muted}>
                {customer.billingCity}
                {customer.billingCity && customer.billingStateCode ? ', ' : ''}
                {customer.billingStateCode
                  ? STATE_NAME_BY_CODE[customer.billingStateCode]
                  : ''}{' '}
                {customer.billingPincode ?? ''}
              </Text>
            ) : null}
            {customer.gstin ? <Text style={s.muted}>GSTIN: {customer.gstin}</Text> : null}
          </View>
          <View style={[s.half, { alignItems: 'flex-end' }]}>
            <Text style={s.label}>Place of Supply</Text>
            <Text>
              {STATE_NAME_BY_CODE[invoice.placeOfSupplyStateCode] ??
                invoice.placeOfSupplyStateCode}
            </Text>
          </View>
        </View>

        {/* Line items */}
        <View style={s.section}>
          <View style={s.tableHead}>
            <Text style={s.cSno}>#</Text>
            <Text style={s.cItem}>Item</Text>
            <Text style={s.cHsn}>HSN/SAC</Text>
            <Text style={s.cQty}>Qty</Text>
            <Text style={s.cRate}>Rate</Text>
            <Text style={s.cTax}>GST</Text>
            <Text style={s.cAmt}>Amount</Text>
          </View>
          {lineItems.map((l, i) => (
            <View style={s.tableRow} key={l.id} wrap={false}>
              <Text style={s.cSno}>{i + 1}</Text>
              <View style={s.cItem}>
                <Text style={s.bold}>{l.name}</Text>
                {l.description ? <Text style={s.muted}>{l.description}</Text> : null}
              </View>
              <Text style={s.cHsn}>{l.hsnSac || '-'}</Text>
              <Text style={s.cQty}>
                {l.quantity} {l.unit}
              </Text>
              <Text style={s.cRate}>{money(l.unitPrice)}</Text>
              <Text style={s.cTax}>
                {l.taxRatePct}% ({money(l.cgst + l.sgst + l.igst)})
              </Text>
              <Text style={s.cAmt}>{money(l.lineTotal)}</Text>
            </View>
          ))}
        </View>

        {/* Totals */}
        <View style={s.totalsWrap}>
          <View style={s.totals}>
            <View style={s.totalRow}>
              <Text style={s.muted}>Subtotal (taxable)</Text>
              <Text>{money(invoice.subtotal)}</Text>
            </View>
            {invoice.discountTotal > 0 ? (
              <View style={s.totalRow}>
                <Text style={s.muted}>Discount</Text>
                <Text>- {money(invoice.discountTotal)}</Text>
              </View>
            ) : null}
            {intraState ? (
              <>
                <View style={s.totalRow}>
                  <Text style={s.muted}>CGST</Text>
                  <Text>{money(invoice.cgstTotal)}</Text>
                </View>
                <View style={s.totalRow}>
                  <Text style={s.muted}>SGST</Text>
                  <Text>{money(invoice.sgstTotal)}</Text>
                </View>
              </>
            ) : (
              <View style={s.totalRow}>
                <Text style={s.muted}>IGST</Text>
                <Text>{money(invoice.igstTotal)}</Text>
              </View>
            )}
            <View style={s.grandRow}>
              <Text style={s.bold}>Grand Total</Text>
              <Text style={s.bold}>{money(invoice.grandTotal)}</Text>
            </View>
            {invoice.amountPaid > 0 ? (
              <>
                <View style={s.totalRow}>
                  <Text style={s.muted}>Paid</Text>
                  <Text>- {money(invoice.amountPaid)}</Text>
                </View>
                <View style={s.totalRow}>
                  <Text style={s.bold}>Amount Due</Text>
                  <Text style={s.bold}>{money(invoice.amountDue)}</Text>
                </View>
              </>
            ) : null}
          </View>
        </View>

        {/* Payment + notes */}
        <View style={s.payBox}>
          {bank ? (
            <View style={s.half}>
              <Text style={s.label}>Payment Details</Text>
              <Text style={s.muted}>A/c name: {bank.accountHolderName}</Text>
              <Text style={s.muted}>A/c no: {bank.accountNumber}</Text>
              <Text style={s.muted}>IFSC: {bank.ifsc}</Text>
              <Text style={s.muted}>
                Bank: {bank.bankName}
                {bank.branch ? `, ${bank.branch}` : ''}
              </Text>
              {bank.upiVpa ? <Text style={s.muted}>UPI: {bank.upiVpa}</Text> : null}
            </View>
          ) : (
            <View style={s.half} />
          )}
          <View style={s.half}>
            {invoice.notes ? (
              <>
                <Text style={s.label}>Notes</Text>
                <Text style={s.muted}>{invoice.notes}</Text>
              </>
            ) : null}
            {invoice.terms ? (
              <>
                <Text style={[s.label, { marginTop: 6 }]}>Terms</Text>
                <Text style={s.muted}>{invoice.terms}</Text>
              </>
            ) : null}
          </View>
        </View>
      </Page>
    </Document>
  )
}
