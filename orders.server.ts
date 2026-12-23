import type { readCart } from './cart.server'
import type { Shipping } from './shipping'

import { randomUUID } from 'node:crypto'

import { db, transaction } from './database.server'

type Order = Awaited<ReturnType<typeof readCart>> & { id: string; shipping: Shipping }

/** Only the customer's own orders are ever searched. The newest comes first. */
export function ordersFor(customerId: string): Order[] {
  const rows = db.prepare('SELECT data FROM orders WHERE customerId = ? ORDER BY rowid DESC').all(customerId)
  return rows.map((row) => JSON.parse(String(row.data)))
}

/** Save the order and take its items out of stock together. */
export function saveOrder(customerId: string, shipping: Shipping, cart: Awaited<ReturnType<typeof readCart>>) {
  const order: Order = { id: randomUUID(), shipping, ...cart }
  transaction(() => {
    const takeStock = db.prepare('UPDATE products SET inventory = inventory - ? WHERE id = ?')
    for (const { product, quantity } of cart.items) takeStock.run(quantity, product.id)
    db.prepare('INSERT INTO orders VALUES (?, ?, ?)').run(order.id, customerId, JSON.stringify(order))
  })
  return order.id
}
