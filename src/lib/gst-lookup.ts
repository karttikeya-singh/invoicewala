import 'server-only'
import { isValidGstin } from './gstin'

export type GstinDetails = {
  legalName?: string
  tradeName?: string
  addressLine1?: string
  city?: string
  pincode?: string
  stateName?: string
  status?: string
}

export type GstLookupResult =
  | { ok: true; data: GstinDetails }
  | { ok: false; error: string }

export function isGstLookupConfigured() {
  const key = process.env.RAPIDAPI_KEY
  const host = process.env.RAPIDAPI_GST_HOST
  return !!key && !!host && !key.includes('replace_me') && !host.includes('replace_me')
}

/**
 * Look up a GSTIN via a RapidAPI GST endpoint. Config via env:
 *   RAPIDAPI_KEY, RAPIDAPI_GST_HOST
 *   RAPIDAPI_GST_PATH   — endpoint path; may contain {gstin} (default "/")
 *   RAPIDAPI_GST_METHOD — "GET" | "POST" (default "GET")
 *   RAPIDAPI_GST_PARAM  — query/body param name if the GSTIN isn't in the path
 *
 * Tested against gst-insights-api.p.rapidapi.com
 * (GET /getGSTDetailsUsingGST/{gstin}); the normalizer also handles the
 * standard GSTN field names from other providers.
 */
export async function lookupGstin(gstinRaw: string): Promise<GstLookupResult> {
  const gstin = gstinRaw.trim().toUpperCase()
  if (!isValidGstin(gstin)) return { ok: false, error: 'Invalid GSTIN format.' }
  if (!isGstLookupConfigured()) {
    return { ok: false, error: 'GST lookup is not configured.' }
  }

  const host = process.env.RAPIDAPI_GST_HOST!
  const rawPath = process.env.RAPIDAPI_GST_PATH ?? '/'
  const pathHasGstin = rawPath.includes('{gstin}')
  const path = rawPath.replace('{gstin}', gstin)
  const method = (process.env.RAPIDAPI_GST_METHOD ?? 'GET').toUpperCase()
  const param = process.env.RAPIDAPI_GST_PARAM ?? 'gstin'

  const base = `https://${host}${path.startsWith('/') ? '' : '/'}${path}`
  const headers: Record<string, string> = {
    'X-RapidAPI-Key': process.env.RAPIDAPI_KEY!,
    'X-RapidAPI-Host': host,
  }

  let url = base
  let body: string | undefined
  if (method === 'GET') {
    if (!pathHasGstin) {
      const u = new URL(base)
      u.searchParams.set(param, gstin)
      url = u.toString()
    }
  } else {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify({ [param]: gstin, gstin, GSTIN: gstin })
  }

  try {
    const res = await fetch(url, { method, headers, body, cache: 'no-store' })
    if (!res.ok) return { ok: false, error: `Lookup failed (HTTP ${res.status}).` }
    const json = await res.json()
    const data = normalizeGstinResponse(json)
    if (!data.legalName && !data.tradeName) {
      return { ok: false, error: 'GSTIN not found or no details returned.' }
    }
    return { ok: true, data }
  } catch (err) {
    console.error('[gst-lookup] error', err)
    return { ok: false, error: 'Could not reach the GST service.' }
  }
}

/** Normalize varied provider envelopes/shapes into common fields. */
function normalizeGstinResponse(json: unknown): GstinDetails {
  const root = asRecord(json) ?? {}

  // Unwrap the payload: `data` may be an array, an object, or the fields may be
  // at the root; also support { result }, { taxpayerInfo }, { message }.
  const d =
    firstRecord(root.data) ??
    asRecord(root.result) ??
    asRecord(root.taxpayerInfo) ??
    asRecord(root.message) ??
    root

  // Address: gst-insights uses principalAddress.address; GSTN uses pradr.addr.
  const pa = asRecord(d.principalAddress) ?? asRecord(d.pradr) ?? {}
  const addr = asRecord(pa.address) ?? asRecord(pa.addr) ?? pa

  const line = [
    addr.buildingNumber ?? addr.bno,
    addr.buildingName ?? addr.bnm,
    addr.floorNumber ?? addr.flno,
    addr.street ?? addr.st,
    addr.location ?? addr.loc,
    addr.locality,
  ]
    .map((x) => (typeof x === 'string' ? x.trim() : ''))
    .filter(Boolean)
    .join(', ')

  return {
    legalName: str(d.legalName) ?? str(d.lgnm) ?? str(d.legal_name),
    tradeName: str(d.tradeName) ?? str(d.tradeNam) ?? str(d.tradNm) ?? str(d.trade_name),
    addressLine1: line || str(addr.address) || undefined,
    city: str(addr.district) ?? str(addr.dst) ?? str(addr.city) ?? str(addr.location) ?? str(addr.loc),
    pincode: str(addr.pincode) ?? str(addr.pncd),
    stateName: str(addr.stateCode) ?? str(addr.stcd) ?? str(addr.state),
    status: str(d.status) ?? str(d.sts),
  }
}

function firstRecord(v: unknown): Record<string, unknown> | undefined {
  if (Array.isArray(v)) return asRecord(v[0])
  return asRecord(v)
}
function asRecord(v: unknown): Record<string, unknown> | undefined {
  return v && typeof v === 'object' && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : undefined
}
function str(v: unknown): string | undefined {
  return typeof v === 'string' && v.trim() ? v.trim() : undefined
}
