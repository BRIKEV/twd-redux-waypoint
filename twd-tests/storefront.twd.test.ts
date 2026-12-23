import { screenDom, twd, userEvent } from 'twd-js'
import { describe, it } from 'twd-js/runner'

import { visit } from './app'

describe('Storefront', () => {
  it('opens the catalog from the homepage', async () => {
    await visit('/')
    await userEvent.click(await screenDom.findByRole('link', { name: 'Browse gear' }))
    twd.should(await screenDom.findByRole('heading', { name: 'Gear catalog' }), 'be.visible')
  })
})
