import type { Product } from './seed.server'

import { db } from './database.server'

export type { Product }

type Review = { author: string; rating: number; text: string }

// SQLite rows have no prototype, and React only sends plain objects to the browser. Copy each row into one.

export async function listProducts() {
  const rows = db.prepare('SELECT * FROM products ORDER BY rowid').all()
  return rows.map((row) => ({ ...row }) as Product)
}

export async function findProduct(id: string) {
  const row = db.prepare('SELECT * FROM products WHERE id = ?').get(id)
  return row && ({ ...row } as Product)
}

export async function listReviews(productId: string) {
  const rows = db.prepare('SELECT author, rating, text FROM reviews WHERE productId = ?').all(productId)
  return rows.map((row) => ({ ...row }) as Review)
}
