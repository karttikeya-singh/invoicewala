// Pure, offline helpers for Indian GSTIN. A GSTIN is 15 chars:
//   [2 state code][10 PAN][1 entity][1 'Z'][1 checksum]
// so the PAN and state are derivable from the number itself — no API needed.

export const GSTIN_REGEX =
  /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/

export function isValidGstin(gstin: string): boolean {
  return GSTIN_REGEX.test(gstin.trim().toUpperCase())
}

/** PAN is characters 3–12 of a GSTIN. Returns '' if the GSTIN is too short. */
export function panFromGstin(gstin: string): string {
  const g = gstin.trim().toUpperCase()
  return g.length >= 12 ? g.slice(2, 12) : ''
}

/** The 2-digit GST state code is the first two characters of a GSTIN. */
export function stateCodeFromGstin(gstin: string): string {
  const g = gstin.trim()
  return g.length >= 2 ? g.slice(0, 2) : ''
}
