import { clerkMiddleware } from '@clerk/nextjs/server'

// Next.js 16 renamed the middleware convention to `proxy`.
// We run Clerk's middleware so `auth()` is available everywhere, but we do NOT
// do path-based protection here (deprecated). Instead each protected area
// (dashboard, onboarding) enforces auth in its layout via `auth.protect()` /
// redirect. Public routes (/, /sign-in, /sign-up, /i/*, /api/public/*,
// /api/webhooks/*) are simply left unprotected.
export default clerkMiddleware()

export const config = {
  matcher: [
    // Skip Next.js internals and static files, unless found in search params
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    // Always run for API routes + Clerk's auto-proxy path
    '/(api|trpc)(.*)',
    '/__clerk/:path*',
  ],
}
