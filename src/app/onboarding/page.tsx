import { redirect } from 'next/navigation'
import { currentUser } from '@clerk/nextjs/server'
import { getCurrentBusiness } from '@/lib/auth'
import { OnboardingWizard } from './onboarding-wizard'

export default async function OnboardingPage() {
  const user = await currentUser()
  if (!user) redirect('/sign-in')

  const business = await getCurrentBusiness()
  if (business?.onboardingComplete) {
    redirect('/dashboard')
  }

  const defaultEmail =
    user.primaryEmailAddress?.emailAddress ??
    user.emailAddresses[0]?.emailAddress ??
    ''

  return (
    <div className="mx-auto w-full max-w-2xl px-6 py-10">
      <div className="mb-8 text-center">
        <span className="text-lg font-bold tracking-tight">
          Invoice<span className="text-indigo-600">Wala</span>
        </span>
        <h1 className="mt-4 text-2xl font-bold text-slate-900">
          Set up your business
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          This information appears on the invoices you send. You can edit it
          anytime in Settings.
        </p>
      </div>
      <OnboardingWizard defaultEmail={defaultEmail} />
    </div>
  )
}
