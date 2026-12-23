import { expect, twd } from 'twd-js'

function app() {
  if (!window.waypointTest) throw new Error('TwdSetup is not mounted.')
  return window.waypointTest
}

const blank = '/__test/blank'

/**
 * Use instead of twd.visit(). It navigates with Waypoint's router, so the page and the test run stay alive.
 *
 * Navigating to the URL that is already open keeps the page mounted, along with its React state. Passing through a
 * blank page unmounts it first. Waypoint updates the address and the page together, once the destination is ready, so
 * leaving the blank page means the visit is complete, even when the route redirects somewhere else.
 */
export async function visit(url: string) {
  app().navigate(blank)
  await twd.waitFor(() => expect(location.pathname).to.equal(blank), { timeout: 5000 })
  app().navigate(url)
  await twd.waitFor(() => expect(location.pathname).to.not.equal(blank), { timeout: 5000 })
}

/** Clear the server session and the Redux store. The page keeps its old data until the next visit(). */
export async function reset() {
  const response = await fetch('/__test/reset', { method: 'POST' })
  if (response.status !== 204) throw new Error(`Reset failed with status ${response.status}.`)
  app().clearStore()
}
