# InvoiceWala — Setup

GST invoicing for Indian merchants. Next.js 16 · Clerk · Neon Postgres · Prisma 7 · Razorpay.

## 1. Prerequisites (accounts)

You'll need free accounts / keys from:

| Service | What to grab | Where |
|---|---|---|
| **Neon** | Postgres connection string (`DATABASE_URL`) | https://console.neon.tech → project → Connection string (pooled) |
| **Clerk** | Publishable + Secret key | https://dashboard.clerk.com → API Keys |
| **Razorpay** | Test Key ID + Secret, Webhook secret | https://dashboard.razorpay.com → Settings → API Keys |
| **Resend** | API key + verified sender | https://resend.com/api-keys |
| **Vercel Blob** | Read/write token (logo uploads) | https://vercel.com/dashboard/stores |

> Neon + Clerk are needed to run anything. Razorpay/Resend/Blob are only needed from Phase 4–5.

## 2. Configure env

Copy the values into `.env` (already created with placeholders). See `.env.example` for the full annotated list.

## 3. Install & migrate

```bash
npm install
npx prisma generate           # generates the typed client (already run)
npx prisma migrate dev --name init   # creates tables in Neon (needs real DATABASE_URL)
```

## 4. Run

```bash
npm run dev        # http://localhost:3000
npx prisma studio  # inspect/edit data in the browser
```

## Project layout

```
prisma/schema.prisma      # full data model (Business, BankAccount, Customer, Item, Invoice, LineItem, Payment)
prisma.config.ts          # Prisma 7 config (schema path, migrations, DATABASE_URL)
src/lib/prisma.ts         # PrismaClient singleton with the Neon serverless adapter
src/lib/money.ts          # paise <-> rupee helpers + INR formatting
src/lib/india.ts          # GST state codes, GST rates, business-type labels
src/middleware.ts         # Clerk auth; public routes = /, /sign-in, /sign-up, /i/*, /api/public/*, /api/webhooks/*
src/components/ui/*        # Button, Input, Label, Textarea, Select, Card, Badge primitives
src/app/                   # landing page, sign-in, sign-up (dashboard/onboarding added in Phase 1)
```
