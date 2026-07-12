# InvoiceWala

GST-compliant invoicing for **Indian merchants**. A business signs up, onboards (identity, GSTIN/PAN, address, bank/UPI), creates customers and catalog items, builds an invoice with live GST calculation, and sends it as a public shareable link + PDF + email. The customer opens the link and pays online via Razorpay (UPI / cards / netbanking); the payment auto-reconciles back to the invoice through a signed webhook.

> One Clerk user = one business. Teams/organizations are out of scope for now.

## Features

- **Onboarding wizard** — business type first, then GSTIN (auto-derives PAN + state offline; optional name/address autofill via a GST lookup API) or PAN for sole proprietors, plus bank/UPI details.
- **GST engine** — automatic CGST + SGST (intra-state) vs IGST (inter-state) based on place of supply, per line item, rolled up to invoice totals. All money handled as integer paise.
- **Invoice builder** — pick a customer, add catalog or ad-hoc line items, live totals; save as draft, finalize to assign an atomic invoice number.
- **Public invoice page** — no-auth shareable link (`/i/[token]`) with the merchant's bank/UPI details, view tracking, and a downloadable PDF.
- **Payments** — Razorpay Checkout with signed webhook reconciliation (supports partial payments) plus manual payment recording (cash / bank transfer).
- **Dashboard & cron** — outstanding / paid / overdue metrics; a daily job flips past-due invoices to overdue.

## Tech stack

| Concern | Choice |
|---|---|
| Framework | Next.js 16 (App Router, Server Actions, Route Handlers), React 19, TypeScript |
| Auth | Clerk 7 |
| Database | Neon Postgres + Prisma 7 (driver adapters) |
| Payments | Razorpay |
| Email | Resend + React Email |
| PDF | @react-pdf/renderer |
| Styling | Tailwind CSS 4 |
| Validation | Zod 4 |
| Hosting | Vercel (+ Vercel Cron, Vercel Blob) |

## Getting started

Prerequisites: Node 20+, and accounts for Neon and Clerk (Razorpay / Resend / Vercel Blob are only needed for the send + pay flow). See [`SETUP.md`](./SETUP.md) for where to obtain each key.

```bash
# 1. Install
npm install

# 2. Configure environment
cp .env.example .env        # fill in DATABASE_URL + Clerk keys (see SETUP.md)
#   secrets can also live in .env.local

# 3. Set up the database
npx prisma generate
npx prisma migrate dev

# 4. Run
npm run dev                 # http://localhost:3000
```

## Scripts

```bash
npm run dev        # dev server
npm run build      # production build (typechecks)
npm run lint       # eslint
npx prisma studio  # inspect/edit data
```

## Architecture

See [`CLAUDE.md`](./CLAUDE.md) for a detailed tour. Highlights:

- **Money is integer paise everywhere** (₹1 = 100 paise) to avoid float errors; convert only at form/display boundaries (`src/lib/money.ts`).
- **GST logic** is a pure, DB-free engine in `src/lib/gst.ts`.
- **Auth** — `src/proxy.ts` (Next 16's middleware convention) only exposes `auth()`; each protected area guards itself via helpers in `src/lib/auth.ts`.
- **Payments** — `applyCapturedPayment` in `src/lib/razorpay.ts` is idempotent and shared by the webhook and checkout callback.
- Server actions live in colocated `actions.ts` files and are Zod-validated (`src/lib/validators.ts`).

## Project structure

```
prisma/schema.prisma      Data model (Business, BankAccount, Customer, Item, Invoice, LineItem, Payment)
src/app/(app)/*           Authenticated app: dashboard, customers, items, invoices, settings
src/app/i/[publicToken]/* Public invoice page + PDF route
src/app/api/*             Razorpay order/verify, webhook, overdue cron
src/lib/*                 GST engine, money, auth, prisma client, razorpay, validators, PDF
src/components/ui/*        Local UI primitives (Tailwind + CVA)
```

## License

MIT
