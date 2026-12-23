import { screenDom, twd, userEvent } from 'twd-js'
import { beforeEach, describe, it } from 'twd-js/runner'

import { reset, visit } from './app'
import { addToCart, click, fillShipping, signIn } from './shopper'

describe('Account', () => {
  beforeEach(reset)

  it('lists a placed order and opens it again', async () => {
    await signIn()
    twd.should(await screenDom.findByText('No orders yet.'), 'be.visible')

    await addToCart('firefly')
    await visit('/checkout')
    await fillShipping()
    await click('button', 'Review order')
    await click('button', 'Pay with WayPal')
    await click('link', 'All orders')

    await userEvent.click(await screenDom.findByRole('link', { name: /USD 39\.50/ }))
    twd.should(await screenDom.findByText('1 × Firefly Camp Lantern'), 'be.visible')
  })

  it('shows a not found page for an unknown order', async () => {
    await signIn()
    await visit('/orders/unknown')
    twd.should(await screenDom.findByRole('heading', { name: 'Order not found' }), 'be.visible')
  })

  it('signs out and empties the cart', async () => {
    await signIn()
    await addToCart('switchback-22')
    await visit('/account')
    await click('button', 'Sign out')

    twd.should(await screenDom.findByRole('link', { name: 'Sign in' }), 'be.visible')
    twd.should(await screenDom.findByRole('link', { name: 'Cart (0)' }), 'be.visible')
  })
})
