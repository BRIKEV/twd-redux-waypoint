import { screenDom, twd } from 'twd-js'
import { beforeEach, describe, it } from 'twd-js/runner'

import { reset, visit } from './app'
import { addToCart, click, fillShipping, signIn } from './shopper'

describe('Checkout', () => {
  beforeEach(reset)

  it('returns to the cart when there is nothing to buy', async () => {
    await signIn()
    await visit('/checkout')
    await twd.url().should('contain.url', '/cart')
    twd.should(await screenDom.findByText('Your cart is empty.'), 'be.visible')
  })

  it('shows the shipping errors and keeps what the customer typed', async () => {
    await signIn()
    await addToCart('switchback-22')
    await visit('/checkout')
    await fillShipping({ Email: 'robin', City: '' })
    await click('button', 'Review order')

    twd.should(await screenDom.findByText('Check the highlighted fields.'), 'be.visible')
    twd.should(screenDom.getByText('Enter an email address with an @ sign.'), 'be.visible')
    twd.should(screenDom.getByText('City is required.'), 'be.visible')
    twd.should(screenDom.getByLabelText('Name'), 'have.value', 'Robin Hiker')
    twd.should(screenDom.getByLabelText('Email'), 'have.value', 'robin')
  })
})
