import { expect, twd } from 'twd-js'

function app() {
  if (!window.waypointTest) throw new Error('TwdSetup is not mounted.')
  return window.waypointTest
}

async function go(url: string) {
  const { href } = new URL(url, location.href)
  app().navigate(url)
  // Waypoint updates the address and the page together, once the destination is ready.
  await twd.waitFor(() => expect(location.href).to.equal(href), { timeout: 5000 })
}

/**
 * Use instead of twd.visit(). It navigates with Waypoint's router, so the page and the test run stay alive.
 *
 * Navigating to the URL that is already open keeps the page mounted, along with its React state. Passing through a
 * blank page unmounts it first.
 */
export async function visit(url: string) {
  await go('/__test/blank')
  await go(url)
}

/** Clear the server session and the Redux store. The page keeps its old data until the next visit(). */
export async function reset() {
  const response = await fetch('/__test/reset', { method: 'POST' })
  if (response.status !== 204) throw new Error(`Reset failed with status ${response.status}.`)
  app().clearStore()
}
