import type { Shipping } from './shipping'

import { createContextKey, createCookie, type RequestMiddleware } from '@reduxjs/waypoint'
import { randomUUID } from 'node:crypto'

import { db } from './database.server'

type Customer = { id: string; name: string }
type Session = { cart: Map<string, number>; customer?: Customer; shipping?: Shipping }

const sessionId = createCookie('outfitters')

function serialize({ cart, ...session }: Session) {
  return JSON.stringify({ ...session, cart: [...cart] })
}

function findSession(id: string): Session | undefined {
  const row = db.prepare('SELECT data FROM sessions WHERE id = ?').get(id)
  if (!row) return
  const session = JSON.parse(String(row.data))
  return { ...session, cart: new Map(session.cart) }
}

function saveSession(id: string, data: string) {
  db.prepare('INSERT OR REPLACE INTO sessions VALUES (?, ?)').run(id, data)
}

export const shopper = createContextKey<Session>('shopper')

export const signedIn = createContextKey<Customer>('signed in customer')

/** Start a private demo account per session. No browser-supplied identity or credentials. */
export function signIn(session: Session) {
  session.customer ??= { id: randomUUID(), name: 'Robin' }
}

export function signOut(session: Session) {
  delete session.customer
  delete session.shipping
  session.cart.clear()
}

export const openSession: RequestMiddleware = async ({ request, context }, next) => {
  const cookie = sessionId.get(request)
  const existing = cookie ? findSession(cookie) : undefined
  const session: Session = existing ?? { cart: new Map() }
  const before = session.customer
  const saved = serialize(session)
  context.set(shopper, session)

  const result = await next()
  result.headers.set('Cache-Control', 'private, no-store')

  // Retire the old cookie when the visitor signs in or out.
  if (!existing || before !== session.customer) {
    if (cookie) db.prepare('DELETE FROM sessions WHERE id = ?').run(cookie)

    const id = randomUUID()
    saveSession(id, serialize(session))
    sessionId.set(result.headers, id, { secure: new URL(request.url).protocol === 'https:' })
  } else if (cookie && serialize(session) !== saved) {
    // Save only real changes, so a slow page load can't overwrite a newer cart.
    saveSession(cookie, serialize(session))
  }
  return result
}
