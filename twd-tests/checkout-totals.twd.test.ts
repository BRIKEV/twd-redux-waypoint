import { screenDom, twd, userEvent } from 'twd-js'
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

async function click(role: 'button' | 'link' | 'radio', name: string | RegExp) {
  await userEvent.click(await screenDom.findByRole(role, { name }))
}

async function see(text: string | RegExp) {
  twd.should(await screenDom.findByText(text), 'be.visible')
}

/** Sign in, put one product in the cart and open the checkout. */
async function openCheckout(productId: string) {
  await visit('/sign-in')
  await click('button', 'Continue as Robin')
  await screenDom.findByRole('heading', { name: 'Welcome, Robin' })

  await visit(`/products/${productId}`)
  await click('button', 'Add to cart')
  await screenDom.findByText('Added to cart.')

  await visit('/checkout')
  await screenDom.findByRole('heading', { name: 'Checkout' })
}

describe('Checkout totals', () => {
  beforeEach(reset)

  it('updates the total without losing the address', async () => {
    await openCheckout('switchback-22')
    await see('Total $79.00')
    await userEvent.type(screenDom.getByLabelText('Name'), 'Robin Hiker')

    await click('button', 'Increase Switchback 22L Daypack')
    await see('Total $158.00')
    twd.should(await screenDom.findByRole('link', { name: 'Cart (2)' }), 'be.visible')

    await click('radio', /Express/)
    await see('Total $170.00')
    twd.should(screenDom.getByLabelText('Name'), 'have.value', 'Robin Hiker')
  })

  it('rejects a coupon until the order is large enough', async () => {
    await openCheckout('switchback-22')
    await userEvent.type(screenDom.getByLabelText('Coupon code'), 'summit25')
    await click('button', 'Apply')
    await see('SUMMIT25 needs a subtotal of $150.00. Add $71.00 more.')
    await see('Total $79.00')

    await click('button', 'Increase Switchback 22L Daypack')
    await see('Total $158.00')
    await click('button', 'Apply')
    await see('Coupon SUMMIT25 applied.')
    await see('Total $133.00')
  })

  it('stops the discount when the order gets too small', async () => {
    await openCheckout('switchback-22')
    await click('button', 'Increase Switchback 22L Daypack')
    await see('Total $158.00')
    await userEvent.type(screenDom.getByLabelText('Coupon code'), 'SUMMIT25')
    await click('button', 'Apply')
    await see('Total $133.00')

    await click('button', 'Decrease Switchback 22L Daypack')
    await see('SUMMIT25 needs a subtotal of $150.00. Add $71.00 more.')
    await see('Total $79.00')
    await userEvent.hover(screenDom.getByRole('button', { name: 'Remove coupon' }))

    await click('button', 'Remove coupon')
    twd.should(await screenDom.findByLabelText('Coupon code'), 'have.value', '')
  })

  it('keeps the quantity within the available stock', async () => {
    await openCheckout('eddy-flask')
    await click('button', 'Increase Eddy Trail Flask')
    await see(/Use a whole number within available stock/)
    await see('Total $28.00')
    twd.should(await screenDom.findByRole('link', { name: 'Cart (1)' }), 'be.visible')
  })

  it('charges the discount and the delivery in the final order', async () => {
    await openCheckout('switchback-22')
    for (const [label, value] of Object.entries(shipping)) {
      await userEvent.type(screenDom.getByLabelText(label), value)
    }
    await click('radio', /Overnight/)
    await see('Total $103.00')
    await userEvent.type(screenDom.getByLabelText('Coupon code'), 'TRAIL10')
    await click('button', 'Apply')
    await see('Total $95.10')

    await click('button', 'Review order')
    await screenDom.findByRole('heading', { name: 'Review order' })
    await see('Total $95.10')
    await click('button', 'Pay with WayPal')

    await screenDom.findByRole('heading', { name: 'Order confirmed' })
    await see('Coupon TRAIL10')
    await see('Overnight delivery')
    await see('Total $95.10')
  })
})
