import Link from 'next/link'
import { UserButton } from '@clerk/nextjs'
import { requireOnboardedBusiness } from '@/lib/auth'
import { AppNav } from '@/components/app-nav'

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const business = await requireOnboardedBusiness()

  return (
    <div className="flex min-h-screen w-full">
      {/* Sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-slate-200 bg-white p-4 md:flex">
        <Link href="/dashboard" className="mb-6 px-3 text-lg font-bold tracking-tight">
          Invoice<span className="text-indigo-600">Wala</span>
        </Link>
        <AppNav />
        <div className="mt-auto rounded-md bg-slate-50 p-3">
          <p className="truncate text-sm font-medium text-slate-900">
            {business.tradingName}
          </p>
          {business.gstin && (
            <p className="truncate text-xs text-slate-500">GSTIN {business.gstin}</p>
          )}
        </div>
      </aside>

      {/* Main */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center justify-between border-b border-slate-200 bg-white px-6">
          <span className="text-sm font-medium text-slate-500 md:hidden">
            Invoice<span className="text-indigo-600">Wala</span>
          </span>
          <div className="ml-auto flex items-center gap-4">
            <UserButton />
          </div>
        </header>
        <main className="flex-1 bg-slate-50 p-6">{children}</main>
      </div>
    </div>
  )
}
