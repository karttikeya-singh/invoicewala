// GST calculation engine. All money is integer PAISE.
//
// India rule: if the supply is intra-state (buyer's place of supply == the
// seller's state) the tax splits into CGST + SGST (half each). Otherwise it is
// inter-state and the whole tax is IGST.

export type GstLineInput = {
  quantity: number
  unitPrice: number // paise, tax-exclusive
  discountPct: number // 0..100
  taxRatePct: number // e.g. 18
}

export type GstLineResult = {
  gross: number // unitPrice * quantity (pre-discount)
  discount: number
  lineSubtotal: number // taxable value (post-discount, pre-tax)
  cgst: number
  sgst: number
  igst: number
  taxAmount: number
  lineTotal: number
}

export type GstInvoiceTotals = {
  lines: GstLineResult[]
  subtotal: number // sum of taxable values
  discountTotal: number
  cgstTotal: number
  sgstTotal: number
  igstTotal: number
  taxTotal: number
  grandTotal: number
}

/** Compute one line's amounts. `intraState` selects CGST+SGST vs IGST. */
export function computeLine(
  input: GstLineInput,
  intraState: boolean,
): GstLineResult {
  const qty = Number.isFinite(input.quantity) ? input.quantity : 0
  const price = Number.isFinite(input.unitPrice) ? input.unitPrice : 0
  const discountPct = clamp(input.discountPct, 0, 100)
  const taxRate = Math.max(0, input.taxRatePct || 0)

  const gross = Math.round(price * qty)
  const discount = Math.round((gross * discountPct) / 100)
  const lineSubtotal = gross - discount
  const taxAmount = Math.round((lineSubtotal * taxRate) / 100)

  let cgst = 0
  let sgst = 0
  let igst = 0
  if (intraState) {
    cgst = Math.round(taxAmount / 2)
    sgst = taxAmount - cgst // remainder keeps the halves exact
  } else {
    igst = taxAmount
  }

  return {
    gross,
    discount,
    lineSubtotal,
    cgst,
    sgst,
    igst,
    taxAmount,
    lineTotal: lineSubtotal + cgst + sgst + igst,
  }
}

/** Compute all lines + rolled-up invoice totals. */
export function computeInvoice(
  inputs: GstLineInput[],
  intraState: boolean,
): GstInvoiceTotals {
  const lines = inputs.map((l) => computeLine(l, intraState))
  const sum = (fn: (l: GstLineResult) => number) =>
    lines.reduce((acc, l) => acc + fn(l), 0)

  const subtotal = sum((l) => l.lineSubtotal)
  const discountTotal = sum((l) => l.discount)
  const cgstTotal = sum((l) => l.cgst)
  const sgstTotal = sum((l) => l.sgst)
  const igstTotal = sum((l) => l.igst)
  const taxTotal = cgstTotal + sgstTotal + igstTotal

  return {
    lines,
    subtotal,
    discountTotal,
    cgstTotal,
    sgstTotal,
    igstTotal,
    taxTotal,
    grandTotal: subtotal + taxTotal,
  }
}

function clamp(n: number, lo: number, hi: number) {
  if (!Number.isFinite(n)) return lo
  return Math.min(hi, Math.max(lo, n))
}
