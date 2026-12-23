import { expect, screenDom, twd, userEvent } from 'twd-js'
import { beforeEach, describe, it } from 'twd-js/runner'

import { reset, visit } from './app'

const shipping = {
  Name: 'Robin Hiker',
  Email: 'robin@example.com',
  'Street address': '1 Trail Road',
  City: 'Boulder',
  Region: 'CO',
  'Postal code': '80301',
}

async function click(role: 'button' | 'link', name: string) {
  await userEvent.click(await screenDom.findByRole(role, { name }))
}

async function addToCart(productId: string) {
  await visit(`/products/${productId}`)
  await click('button', 'Add to cart')
  await screenDom.findByText('Added to cart.')
}

describe('Storefront', () => {
  beforeEach(reset)

  it('opens the catalog from the homepage', async () => {
    await visit('/')
    await click('link', 'Browse gear')
    twd.should(await screenDom.findByRole('heading', { name: 'Gear catalog' }), 'be.visible')
  })

  it('adds a product and updates the cart count in the header', async () => {
    await addToCart('switchback-22')
    twd.should(await screenDom.findByRole('link', { name: 'Cart (1)' }), 'be.visible')
  })

  it('starts each test with an empty cart', async () => {
    await visit('/cart')
    twd.should(await screenDom.findByText('Your cart is empty.'), 'be.visible')
    twd.should(await screenDom.findByRole('link', { name: 'Cart (0)' }), 'be.visible')
  })

  it('remembers a viewed product in the Redux store', async () => {
    const recent = { name: 'Recently viewed in this list' }
    await visit('/products')
    await screenDom.findByRole('heading', { name: 'Gear catalog' })
    expect(screenDom.queryByRole('heading', recent)).to.equal(null)

    await visit('/products/switchback-22')
    await screenDom.findByRole('heading', { name: 'Switchback 22L Daypack' })
    await visit('/products')
    twd.should(await screenDom.findByRole('heading', recent), 'be.visible')
  })

  it('asks a signed-out customer to sign in before checkout', async () => {
    await addToCart('switchback-22')
    await click('link', 'Cart (1)')
    await click('link', 'Checkout')
    twd.should(await screenDom.findByRole('heading', { name: 'Try a demo account' }), 'be.visible')
  })

  it('places an order', async () => {
    await addToCart('switchback-22')
    await click('link', 'Cart (1)')
    await click('link', 'Checkout')
    await click('button', 'Continue as Robin')

    await screenDom.findByRole('heading', { name: 'Shipping details' })
    for (const [label, value] of Object.entries(shipping)) {
      await userEvent.type(screenDom.getByLabelText(label), value)
    }
    await click('button', 'Review order')
    await click('button', 'Pay with WayPal')

    twd.should(await screenDom.findByRole('heading', { name: 'Order confirmed' }), 'be.visible')
    twd.should(await screenDom.findByText(/Thanks, Robin Hiker/), 'be.visible')
    twd.should(await screenDom.findByRole('link', { name: 'Cart (0)' }), 'be.visible')
  })
})
