import { expect, screenDom, twd, userEvent } from 'twd-js'
import { beforeEach, describe, it } from 'twd-js/runner'

import { reset, visit } from './app'
import { click } from './shopper'

const productNames = () => screenDom.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)

describe('Catalog', () => {
  beforeEach(reset)

  it('filters the gear by category and name', async () => {
    await visit('/products')
    await userEvent.selectOptions(await screenDom.findByLabelText('Category'), 'Tents')
    await userEvent.type(screenDom.getByLabelText('Search gear'), 'solo')
    await click('button', 'Apply')

    await twd.waitFor(() => expect(productNames()).to.deep.equal(['Ridgeline Solo Tent']))
    await twd.url().should('contain.url', 'category=Tents')
  })

  it('sorts the gear by price', async () => {
    await visit('/products?category=Tents')
    await click('link', 'Price')

    await twd.waitFor(() =>
      expect(productNames()).to.deep.equal([
        'Ridgeline Solo Tent',
        'Alder Two-Person Tent',
        'Meadow Four-Person Tent',
      ]),
    )
  })

  it('explains when no gear matches the search', async () => {
    await visit('/products?q=kayak')
    twd.should(await screenDom.findByText(/No matching gear/), 'be.visible')

    await click('link', 'Clear filters')
    twd.should(await screenDom.findByText('Switchback 22L Daypack'), 'be.visible')
  })

  it('streams the reviews after the product', async () => {
    await visit('/products/switchback-22')
    twd.should(await screenDom.findByRole('heading', { name: 'Switchback 22L Daypack' }), 'be.visible')
    twd.should(await screenDom.findByText('Loading reviews…'), 'be.visible')
    twd.should(await screenDom.findByText(/Fits my lunch/, {}, { timeout: 3000 }), 'be.visible')
  })

  it('shows a not found page for an unknown product', async () => {
    await visit('/products/unknown')
    twd.should(await screenDom.findByRole('heading', { name: 'Product not found' }), 'be.visible')
  })
})
