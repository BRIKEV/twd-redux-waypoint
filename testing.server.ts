import type { RequestMiddleware } from '@reduxjs/waypoint'

import { resetDatabase } from './database.server'
import { shopper, signOut } from './session.server'

/**
 * Development only. Restore the seed data and sign the caller out, so each test starts from the same database. It
 * affects everyone who uses this database, so give each parallel run its own.
 */
export const resetSession: RequestMiddleware = ({ request, context }) => {
  if (process.env.NODE_ENV !== 'development') return
  if (request.method !== 'POST' || new URL(request.url).pathname !== '/__test/reset') return

  signOut(context.get(shopper))
  resetDatabase()
  return new Response(null, { status: 204 })
}
