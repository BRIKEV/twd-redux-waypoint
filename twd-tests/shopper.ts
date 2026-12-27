import { screenDom, userEvent } from 'twd-js'

import { visit } from './app'

/** The steps a customer repeats across this store's tests. */

export async function click(role: 'button' | 'link', name: string) {
  await userEvent.click(await screenDom.findByRole(role, { name }))
}

export async function addToCart(productId: string) {
  await visit(`/products/${productId}`)
  await click('button', 'Add to cart')
  await screenDom.findByText('Added to cart.')
}

export async function signIn() {
  await visit('/sign-in')
  await click('button', 'Continue as Robin')
  await screenDom.findByRole('heading', { name: 'Welcome, Robin' })
}

const shipping = {
  Name: 'Robin Hiker',
  Email: 'robin@example.com',
  'Street address': '1 Trail Road',
  City: 'Boulder',
  Region: 'CO',
  'Postal code': '80301',
}

export async function fillShipping(changes: Partial<typeof shipping> = {}) {
  await screenDom.findByRole('heading', { name: 'Shipping details' })
  for (const [label, value] of Object.entries({ ...shipping, ...changes })) {
    const field = screenDom.getByLabelText(label)
    await userEvent.clear(field)
    if (value) await userEvent.type(field, value)
  }
}
