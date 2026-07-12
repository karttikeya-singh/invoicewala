# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

**InvoiceWala** — a GST-compliant invoicing product for **Indian merchants**. A merchant signs up (Clerk), onboards their business (identity, GSTIN/PAN, address, bank/UPI), creates customers and catalog items, builds an invoice with live GST calculation, and sends it as a public shareable link + PDF + email. The customer opens the link and pays online via Razorpay (UPI/cards/netbanking); payment auto-reconciles back to the invoice via webhook.

Model: **one Clerk user = one Business** (`Business.clerkUserId` is unique). Teams/orgs are out of scope.

## Commands

```bash
npm run dev                          # dev server at http://localhost:3000
npm run build                        # production build (also typechecks)
npm run lint                         # eslint (next core-web-vitals + typescript)
npx tsc --noEmit                     # typecheck only (no test runner in this repo)

npx prisma generate                  # regenerate typed client into src/generated/prisma
npx prisma migrate dev --name <name> # create + apply a migration (needs real DATABASE_URL)
npx prisma studio                    # inspect/edit data in the browser
```

There is **no test suite**. Verification is done by running the app and inspecting data in Prisma Studio (see the plan file `~/.claude/plans/snug-churning-blum.md` for the end-to-end happy path).

Env: `.env` holds `DATABASE_URL`; `.env.local` holds Clerk/Razorpay/Resend/RapidAPI/Blob keys. `.env.example` is the annotated reference. **`.npmrc` points npm's cache at `/private/tmp/claude-501/npm-cache`** because the global cache is root-owned — don't remove it, and use `npx` rather than `npm install -g`.

## Version-specific gotchas (this repo is on bleeding-edge majors)

- **Next.js 16**: middleware is renamed — the convention is `src/proxy.ts`, NOT `middleware.ts`. Do not create `middleware.ts` (Next errors if both exist).
- **Clerk 7**: `<SignedIn>/<SignedOut>` are gone → use `<Show when="signed-in|signed-out">`. `createRouteMatcher` path-protection is deprecated → `proxy.ts` runs bare `clerkMiddleware()` and each protected area guards itself in-layout (see Auth below). `afterSignOutUrl` is a `<ClerkProvider>` prop, not `<UserButton>`.
- **Prisma 7**: uses the new `prisma-client` generator + **driver adapters**. The client is generated to `src/generated/prisma` (imported as `@/generated/prisma/client`), NOT `@prisma/client`. Enums come from `@/generated/prisma/enums`. The datasource URL lives in `prisma.config.ts` (which does `import 'dotenv/config'`), not in `schema.prisma`.
- **Zod 4**: `issue.path` is `PropertyKey[]` (can include symbols) — always `.map(String)` before joining (see `zodFieldErrors`).
- **@react-pdf/renderer**: listed in `serverExternalPackages` (next.config.ts) so it isn't bundled; it's Node-runtime only.

## Architecture

### Money — always integer paise
**Every monetary value in the DB and in calculations is integer paise** (₹1 = 100 paise) to avoid float errors. `src/lib/money.ts` converts (`toPaise`/`toRupees`) and formats (`formatINR` uses the ₹ symbol; `formatRupeeNumber` omits it — used in the PDF whose built-in Helvetica lacks the ₹ glyph, where "Rs." is prefixed instead). When adding fields or reading amounts, assume paise unless a variable is explicitly rupees (form inputs are rupees and converted at the boundary).

### GST engine (`src/lib/gst.ts`)
Pure, DB-free functions. The core India rule: compare the invoice's `placeOfSupplyStateCode` (customer state) against the seller's `Business.stateCode`.
- **Intra-state** (same code) → tax splits into **CGST + SGST** (half each; `sgst = taxAmount - cgst` so the halves stay exact after rounding).
- **Inter-state** (different) → whole tax is **IGST**.
`computeLine` does one line; `computeInvoice` maps lines and rolls up totals. `intraState` is a boolean the caller derives. Line amounts are **snapshotted** onto `InvoiceLineItem` at save time so later catalog edits never mutate historical invoices.

### Invoice lifecycle & numbering
Status enum: `DRAFT → SENT/VIEWED → PARTIALLY_PAID → PAID`, plus `OVERDUE` and `VOID`. `invoiceNumber` is **null while DRAFT** and assigned only on **finalize** (`finalizeInvoice` in `src/app/(app)/invoices/actions.ts`): inside a `$transaction`, it reads `Business.nextInvoiceNumber`, formats `${invoicePrefix}${padStart(4,'0')}`, and increments the counter atomically. Never assign invoice numbers outside that transaction. Totals (`amountPaid`/`amountDue`/`status`) are recomputed by `applyCapturedPayment` and the manual-payment path.

### Auth & route protection (`src/lib/auth.ts`)
`proxy.ts` only makes `auth()` available everywhere — it does NOT gate paths. Protection is enforced per-area in layouts/pages via these helpers:
- `requireUserId()` → redirects to `/sign-in` if signed out.
- `requireOnboardedBusiness()` → the guard for **all `(app)` pages**; redirects to `/onboarding` unless the user has a business with `onboardingComplete`.
- `getCurrentBusiness()` / `getUserId()` → non-redirecting variants.
Public (unauthenticated) surfaces: `/`, `/sign-in`, `/sign-up`, `/i/*` (public invoice), `/api/public/*`, `/api/webhooks/*`.

### Route groups
- `src/app/(app)/*` — the authenticated app (dashboard, customers, items, invoices, settings). Each is a Server Component page + colocated `actions.ts` (server actions, Zod-validated) + client `*-form`/`*-builder` components.
- `src/app/i/[publicToken]/*` — the public, no-auth invoice page (sets `viewedAt` on open), its `pdf/route.ts`, and Razorpay checkout client actions.
- `src/app/api/*` — `public/invoices/[publicToken]/{order,verify}` (Razorpay order create + checkout callback verify), `webhooks/razorpay` (HMAC-verified `payment.captured`), `cron/overdue` (daily Vercel Cron per `vercel.json`, flips past-due → OVERDUE).

### Razorpay (`src/lib/razorpay.ts`)
Secret key is **server-only** (only `NEXT_PUBLIC_RAZORPAY_KEY_ID`, the public key, reaches the browser). `verifyPaymentSignature` (checkout callback) and `verifyWebhookSignature` both use timing-safe HMAC-SHA256. **`applyCapturedPayment` is idempotent** — keyed on the unique `razorpayPaymentId`, safe to call from BOTH the webhook and the checkout success callback; it recomputes invoice totals in a transaction. Keep it idempotent when editing.

### Data access & presentation
`src/lib/invoice-query.ts` centralizes the fully-populated invoice fetch (`fullInvoiceInclude`) with business-scoped (`findFullInvoiceById`) and token-scoped (`findFullInvoiceByToken`) variants, plus `toInvoiceViewData` which maps the Prisma row to the presentational `InvoiceViewData` shape shared by the on-screen `<invoice-view>` and the PDF. When changing what an invoice displays, update the view shape here, not in each consumer.

### GST/GSTIN helpers
- `src/lib/gstin.ts` — pure, offline: `isValidGstin`, `panFromGstin` (chars 2–12), `stateCodeFromGstin` (chars 0–2). A GSTIN encodes state + PAN, so these never need an API.
- `src/lib/gst-lookup.ts` — `server-only`; optional name/address autofill via a RapidAPI GST endpoint, fully env-configurable (`RAPIDAPI_KEY`, `RAPIDAPI_GST_HOST/PATH/METHOD/PARAM`). `isGstLookupConfigured()` gates it. The normalizer handles both the tested `gst-insights-api` shape (`data` as array, camelCase) and standard GSTN short codes. The RapidAPI key stays server-side — lookup is invoked from the `fetchGstinDetails` server action in onboarding.
- `src/lib/india.ts` — `INDIAN_STATES` (37 GST state codes), `STATE_NAME_BY_CODE`, `GST_RATES`, `BUSINESS_TYPE_LABELS`.

### Validation
All server-action input is validated with Zod schemas in `src/lib/validators.ts` (business, bank, customer, item, invoice line/invoice). Note `businessSchema.superRefine`: `SOLE_PROP` requires `pan`; every other business type requires `gstin`. Field errors are flattened via `zodFieldErrors` (`action-utils.ts`) into `{ "path.field": message }` for the forms.

### DB client
`src/lib/prisma.ts` is a singleton using `PrismaNeon` (Neon serverless driver over WebSockets — `neonConfig.webSocketConstructor = ws`). Import `prisma` from here everywhere; never `new PrismaClient()` inline.

## Conventions

- Server actions live in a colocated `actions.ts` per feature and return `ActionResult` / `{ ok, error?, fieldErrors? }`; client form components consume that shape.
- UI primitives are a small local kit in `src/components/ui/*` (button, input, select, card, badge, field…) styled with Tailwind 4 (CSS-based) + `class-variance-authority`; there's no external component library to add to.
- Prefer paise integers end-to-end; convert to/from rupees only at form and display boundaries.
