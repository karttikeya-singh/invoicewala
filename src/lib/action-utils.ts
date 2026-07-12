import type { ZodError } from 'zod'

export type ActionResult<T = undefined> = {
  ok: boolean
  error?: string
  fieldErrors?: Record<string, string>
  data?: T
}

/** Flatten a ZodError into a { "path.to.field": message } map. */
export function zodFieldErrors(error: ZodError): Record<string, string> {
  const out: Record<string, string> = {}
  for (const issue of error.issues) {
    out[issue.path.map((p) => String(p)).join('.')] = issue.message
  }
  return out
}
