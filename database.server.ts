import { DatabaseSync } from 'node:sqlite'

import { products, reviews } from './seed.server'

/** Give each parallel test run its own file with DATABASE_FILE. */
export const db = new DatabaseSync(process.env.DATABASE_FILE ?? 'storefront.db')

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA busy_timeout = 5000;
  CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT NOT NULL, category TEXT NOT NULL,
    priceCents INTEGER NOT NULL, image TEXT NOT NULL, inventory INTEGER NOT NULL CHECK (inventory >= 0)
  );
  CREATE TABLE IF NOT EXISTS reviews (
    productId TEXT NOT NULL, author TEXT NOT NULL, rating INTEGER NOT NULL, text TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, data TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY, customerId TEXT NOT NULL, data TEXT NOT NULL);
`)

/** Run every statement or none. */
export function transaction<Result>(run: () => Result) {
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = run()
    db.exec('COMMIT')
    return result
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

/** Empty every table and load the seed data again. */
export function resetDatabase() {
  transaction(() => {
    db.exec('DELETE FROM orders; DELETE FROM sessions; DELETE FROM reviews; DELETE FROM products;')

    const product = db.prepare(
      'INSERT INTO products VALUES (:id, :name, :description, :category, :priceCents, :image, :inventory)',
    )
    for (const row of products) product.run(row)

    const review = db.prepare('INSERT INTO reviews VALUES (:productId, :author, :rating, :text)')
    for (const row of reviews) review.run(row)
  })
}

if (!db.prepare('SELECT 1 FROM products').get()) resetDatabase()
