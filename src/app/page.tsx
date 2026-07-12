import Link from 'next/link'
import { Show } from '@clerk/nextjs'
import { Button } from '@/components/ui/button'

const features = [
  {
    title: 'GST-ready invoices',
    body: 'Auto CGST/SGST for in-state and IGST for inter-state supplies, with HSN/SAC and place of supply.',
  },
  {
    title: 'Share a link',
    body: 'Send a secure invoice link by email. Customers view a clean invoice with your bank & UPI details.',
  },
  {
    title: 'Collect online',
    body: 'Accept UPI, cards and netbanking via Razorpay. Payments reconcile back to the invoice automatically.',
  },
  {
    title: 'Stay on top',
    body: 'Track draft, sent, viewed, paid and overdue invoices with reminders and a live dashboard.',
  },
]

export default function Home() {
  return (
    <main className="flex-1">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <span className="text-lg font-bold tracking-tight">
          Invoice<span className="text-indigo-600">Wala</span>
        </span>
        <nav className="flex items-center gap-3">
          <Show when="signed-out">
            <Link href="/sign-in">
              <Button variant="ghost" size="sm">
                Sign in
              </Button>
            </Link>
            <Link href="/sign-up">
              <Button variant="primary" size="sm">
                Get started
              </Button>
            </Link>
          </Show>
          <Show when="signed-in">
            <Link href="/dashboard">
              <Button variant="primary" size="sm">
                Go to dashboard
              </Button>
            </Link>
          </Show>
        </nav>
      </header>

      <section className="mx-auto max-w-6xl px-6 pb-16 pt-12 text-center">
        <p className="mb-3 inline-block rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700">
          Built for Indian businesses
        </p>
        <h1 className="mx-auto max-w-3xl text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
          GST invoicing that gets you paid faster
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-slate-600">
          Create professional, GST-compliant invoices, send them to your
          customers, and collect payments online via UPI, cards and netbanking.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Show when="signed-out">
            <Link href="/sign-up">
              <Button variant="primary" size="lg">
                Start invoicing free
              </Button>
            </Link>
            <Link href="/sign-in">
              <Button variant="outline" size="lg">
                Sign in
              </Button>
            </Link>
          </Show>
          <Show when="signed-in">
            <Link href="/dashboard">
              <Button variant="primary" size="lg">
                Go to dashboard
              </Button>
            </Link>
          </Show>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-6 px-6 pb-24 sm:grid-cols-2 lg:grid-cols-4">
        {features.map((f) => (
          <div
            key={f.title}
            className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <h3 className="font-semibold text-slate-900">{f.title}</h3>
            <p className="mt-2 text-sm text-slate-600">{f.body}</p>
          </div>
        ))}
      </section>
    </main>
  )
}
