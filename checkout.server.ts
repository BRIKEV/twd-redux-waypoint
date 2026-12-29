import type { Session } from './session.server'

import { readCart } from './cart.server'

const deliveryOptions = [
  { id: 'standard', name: 'Standard', time: '4 to 6 days', cents: 0 },
  { id: 'express', name: 'Express', time: '2 days', cents: 1200 },
  { id: 'overnight', name: 'Overnight', time: 'Next day', cents: 2400 },
] as const

type Coupon = { minimumCents: number; discountCents: (subtotal: number) => number }

const coupons = new Map<string, Coupon>([
  ['TRAIL10', { minimumCents: 0, discountCents: (subtotal) => Math.round(subtotal / 10) }],
  ['SUMMIT25', { minimumCents: 15000, discountCents: () => 2500 }],
])

const price = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })

/** Explain why a coupon does not apply to this subtotal, or return undefined when it does. */
function couponProblem(code: string, subtotal: number) {
  const coupon = coupons.get(code)
  if (!coupon) return 'This coupon does not exist or has expired.'
  if (subtotal >= coupon.minimumCents) return

  const missing = coupon.minimumCents - subtotal
  return `${code} needs a subtotal of ${price.format(coupon.minimumCents / 100)}. Add ${price.format(missing / 100)} more.`
}

/** Work out every amount on the server. The browser sends only choices, never prices. */
export async function readCheckout({ cart, delivery: choice, coupon: code }: Session) {
  const { items, subtotal } = await readCart(cart)
  const delivery = deliveryOptions.find((option) => option.id === choice) ?? deliveryOptions[0]

  // The cart may have changed since the coupon was accepted, so check it again.
  const problem = code ? couponProblem(code, subtotal) : undefined
  const discountCents = code && !problem ? (coupons.get(code)?.discountCents(subtotal) ?? 0) : 0

  return {
    items,
    subtotal,
    delivery,
    coupon: code ? { code, discountCents, problem: problem ?? null } : null,
    total: subtotal - discountCents + delivery.cents,
  }
}

export type CheckoutSummary = Awaited<ReturnType<typeof readCheckout>>

export function listDeliveryOptions() {
  return deliveryOptions
}

/** Save a delivery option. Return false when it is not one of ours. */
export function chooseDelivery(session: Session, id: unknown) {
  const option = deliveryOptions.find((option) => option.id === id)
  if (!option) return false
  session.delivery = option.id
  return true
}

/** Save a coupon, or return the reason it was rejected. */
export async function applyCoupon(session: Session, input: unknown) {
  const code = typeof input === 'string' ? input.trim().toUpperCase() : ''
  if (!code) return 'Enter a coupon code.'

  const { subtotal } = await readCart(session.cart)
  const problem = couponProblem(code, subtotal)
  if (!problem) session.coupon = code
  return problem
}
