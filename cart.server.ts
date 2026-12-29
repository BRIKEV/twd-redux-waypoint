import { findProduct, listProducts } from './catalog.server'

export type Cart = Map<string, number>

export function countItems(cart: Cart) {
  return [...cart.values()].reduce((total, quantity) => total + quantity, 0)
}

/** Change one line, or remove it with 0. Return the reason when the quantity is not allowed. */
export async function changeQuantity(cart: Cart, input: { id: string; quantity: number }) {
  const product = typeof input?.id === 'string' && (await findProduct(input.id))
  if (
    !product ||
    !cart.has(product.id) ||
    !Number.isInteger(input.quantity) ||
    input.quantity < 0 ||
    input.quantity > product.inventory
  ) {
    return 'Use a whole number within available stock. Try decreasing the quantity.'
  }

  if (input.quantity === 0) cart.delete(product.id)
  else cart.set(product.id, input.quantity)
}

/** Price every line from the catalog, even when the client already displayed a total. */
export async function readCart(cart: Cart) {
  const products = await listProducts()
  const items = products
    .filter((product) => cart.has(product.id))
    .map((product) => {
      const quantity = cart.get(product.id) ?? 0
      return { product, quantity, lineCents: product.priceCents * quantity }
    })

  const subtotal = items.reduce((sum, item) => sum + item.lineCents, 0)
  return { items, subtotal }
}
