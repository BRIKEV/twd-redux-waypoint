import { screenDom, twd } from 'twd-js'
import { beforeEach, describe, it } from 'twd-js/runner'

import { reset, visit } from './app'
import { addToCart, click } from './shopper'

describe('Cart', () => {
  beforeEach(reset)

  it('changes the quantity and the subtotal', async () => {
    await addToCart('switchback-22')
    await visit('/cart')

    await click('button', 'Increase Switchback 22L Daypack')
    twd.should(await screenDom.findByText('Subtotal $158.00'), 'be.visible')
    twd.should(await screenDom.findByRole('link', { name: 'Cart (2)' }), 'be.visible')

    await click('button', 'Decrease Switchback 22L Daypack')
    twd.should(await screenDom.findByText('Subtotal $79.00'), 'be.visible')
    twd.should(await screenDom.findByRole('link', { name: 'Cart (1)' }), 'be.visible')
  })

  it('stops at the available stock', async () => {
    await addToCart('eddy-flask')
    await visit('/cart')

    await click('button', 'Increase Eddy Trail Flask')
    twd.should(await screenDom.findByText(/Use a whole number within available stock/), 'be.visible')
    twd.should(await screenDom.findByRole('link', { name: 'Cart (1)' }), 'be.visible')
  })

  it('removes a product from the cart', async () => {
    await addToCart('switchback-22')
    await visit('/cart')

    await click('button', 'Remove')
    twd.should(await screenDom.findByText('Your cart is empty.'), 'be.visible')
    twd.should(await screenDom.findByRole('link', { name: 'Cart (0)' }), 'be.visible')
  })
})
