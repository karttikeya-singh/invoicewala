import { auth } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import { prisma } from './prisma'

/** Returns the current Clerk userId or null (no redirect). */
export async function getUserId() {
  const { userId } = await auth()
  return userId
}

/** Returns the current userId, redirecting to sign-in if unauthenticated. */
export async function requireUserId() {
  const { userId } = await auth()
  if (!userId) redirect('/sign-in')
  return userId
}

/** Fetch the Business for the current user (or null), with bank accounts. */
export async function getCurrentBusiness() {
  const { userId } = await auth()
  if (!userId) return null
  return prisma.business.findUnique({
    where: { clerkUserId: userId },
    include: { bankAccounts: { orderBy: { isDefault: 'desc' } } },
  })
}

/**
 * Guard for all authenticated app pages: requires a signed-in user with a
 * fully onboarded business. Redirects to sign-in or onboarding otherwise.
 */
export async function requireOnboardedBusiness() {
  const { userId } = await auth()
  if (!userId) redirect('/sign-in')

  const business = await prisma.business.findUnique({
    where: { clerkUserId: userId },
    include: { bankAccounts: { orderBy: { isDefault: 'desc' } } },
  })

  if (!business || !business.onboardingComplete) {
    redirect('/onboarding')
  }
  return business
}
