// All money in this app is stored and computed as integer PAISE (₹1 = 100 paise).

/** Convert a rupee amount (number or string) to integer paise. */
export function toPaise(rupees: number | string): number {
  const n = typeof rupees === 'string' ? parseFloat(rupees) : rupees
  if (!Number.isFinite(n)) return 0
  return Math.round(n * 100)
}

/** Convert integer paise to a rupee number. */
export function toRupees(paise: number): number {
  return paise / 100
}

/** Format integer paise as an INR currency string, e.g. ₹1,23,456.00 */
export function formatINR(paise: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(paise / 100)
}

/**
 * Format integer paise as a grouped decimal WITHOUT a currency symbol, e.g.
 * 1,23,456.00. Used in the PDF (whose built-in font lacks the ₹ glyph) where we
 * prefix "Rs." instead.
 */
export function formatRupeeNumber(paise: number): string {
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(paise / 100)
}
