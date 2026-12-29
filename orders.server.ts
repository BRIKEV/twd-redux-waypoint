import type { CheckoutSummary } from './checkout.server'
import type { Shipping } from './shipping'

import { randomUUID } from 'node:crypto'

type Order = CheckoutSummary & { id: string; shipping: Shipping }

// Bucket by the server's customer ID. Only the customer's own orders are ever searched.
const history = new Map<string, Order[]>()

export function ordersFor(customerId: string) {
  return history.get(customerId) ?? []
}

export function saveOrder(customerId: string, shipping: Shipping, summary: CheckoutSummary) {
  const order = { id: randomUUID(), shipping, ...summary }
  history.set(customerId, [order, ...ordersFor(customerId)])
  return order.id
}
