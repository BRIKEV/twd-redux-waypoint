import type { RequestMiddleware } from '@reduxjs/waypoint'

import { shopper, signOut } from './session.server'

/**
 * Development only. Empty the caller's own session, so each test starts signed out with an empty cart. Other
 * browsers keep theirs, and past orders become unreachable because the next sign-in creates a new customer.
 */
export const resetSession: RequestMiddleware = ({ request, context }) => {
  if (process.env.NODE_ENV !== 'development') return
  if (request.method !== 'POST' || new URL(request.url).pathname !== '/__test/reset') return

  signOut(context.get(shopper))
  return new Response(null, { status: 204 })
}
