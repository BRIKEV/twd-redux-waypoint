# Redux Waypoint testing with TWD

A working example of how to test a [Redux Waypoint](https://waypoint.reduxjs.org/) app in the browser with [TWD (Test While Developing)](https://twd.dev). The tests run in a sidebar next to your app and use the real loaders, actions, middleware and sessions. No request is mocked.

![Three Redux Waypoint tests played from the TWD sidebar: an unknown order, a cart at the stock limit and a shipping form with errors](./docs/twd-redux-waypoint-testing.gif)

> **This branch uses a real database.** The catalog, sessions and orders are in SQLite, and an order takes its items out of stock. The tests, routes and components are the same as in `main`. Only the server files that store data changed, and `reset()` now restores the seed data.

## Run it

You need pnpm and Node.js 24.20 or newer in the 24.x line, or Node.js 26 or later.

```sh
pnpm install
pnpm dev
```

Open http://localhost:5190 and press **Run All** in the sidebar.

To run the same tests headlessly, keep the dev server running and use a second terminal:

```sh
pnpm test:ci
```

## Why TWD for Redux Waypoint

The official [testing guide](https://waypoint.reduxjs.org/docs/guides/testing/) covers unit tests for plain functions and `fetch` requests against a production build. For hydration, links and forms, it tells you to run the app in a browser, but it doesn't suggest a tool. TWD covers that part:

- **See every scenario.** Each test is listed next to your app. Run one and the app stays on the screen it reached, a bit like opening a story in Storybook, but with your real routes and data.
- **No rebuild.** Tests run on the dev server and reload when you edit them.
- **Fast.** The 19 tests here, including two full checkouts, take about 15 seconds.
- **Same tests in CI.** `twd-cli` runs them headlessly with no changes.
- **Coverage for both sides.** One report combines browser and server code.

The two approaches work well together. Keep unit tests for pure logic, and use requests to check status codes or pages without JavaScript.

## What is tested

The app is an outdoor equipment store with a catalog, cart, sign-in, checkout and orders. The tests are in [`twd-tests`](./twd-tests), with one file for each area. Steps they share, such as signing in, are in [`shopper.ts`](./twd-tests/shopper.ts).

| Test | Waypoint feature |
| --- | --- |
| Opens the catalog from the homepage | `Link` navigation and loaders |
| Adds a product and updates the cart count | Actions and revalidation of the parent layout |
| Starts each test with an empty cart | Session reset between tests |
| Remembers a viewed product | Your own Redux slice, read with `select` |
| Asks a signed-out customer to sign in | Route middleware and redirects |
| Places an order | Forms, sessions and the full checkout |
| Filters, sorts and searches the catalog | `GET` forms and search params in loaders |
| Streams the reviews after the product | Deferred data and `Suspense` |
| Shows a not found page for an unknown product or order | Loader responses with a status |
| Changes quantities, removes products and stops at the available stock | `useAction` and action issues |
| Shows the shipping errors and keeps what the customer typed | Field errors and preserved form values |
| Returns to the cart when there is nothing to buy | Redirects from a loader |
| Lists a placed order and signs out | Data for the signed-in customer |

A test reads like the steps a customer takes:

```ts
it('adds a product and updates the cart count in the header', async () => {
  await visit('/products/switchback-22')
  await userEvent.click(await screenDom.findByRole('button', { name: 'Add to cart' }))
  await screenDom.findByText('Added to cart.')
  twd.should(await screenDom.findByRole('link', { name: 'Cart (1)' }), 'be.visible')
})
```

## Add TWD to your own Waypoint app

Install the packages:

```sh
pnpm add -D twd-js twd-cli
```

### 1. Add the Vite plugin

```ts
// vite.config.ts
import { waypoint } from '@reduxjs/waypoint-vite'
import { twd, twdHmr } from 'twd-js/vite-plugin'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [
    waypoint(),
    twd({ testFilePattern: '/twd-tests/**/*.twd.test.ts', serviceWorker: false }),
    twdHmr(),
  ],
})
```

The service worker is off because these tests don't mock requests. Loaders run on the server, where a browser service worker can't intercept their data calls.

### 2. Load the sidebar after hydration

Waypoint renders its own HTML, so the plugin has no `index.html` to add its script to. Render [`TwdSetup`](./twd-tests/TwdSetup.tsx) in your root layout instead:

```tsx
// routes/layout.tsx
{import.meta.env.DEV && <TwdSetup />}
<div id="root">
  {/* header and children */}
</div>
```

- `TwdSetup` adds the script in an effect. If the sidebar loads before hydration, it changes the margins of `<html>` and React reports a mismatch.
- `#root` tells TWD where your app is. Without it, TWD searches only the first element in `<body>`, which here was the header.

### 3. Navigate with Waypoint's router

Use the `visit()` helper from [`twd-tests/app.ts`](./twd-tests/app.ts) instead of `twd.visit()`.

`twd.visit()` changes the URL with `history.pushState` and a `popstate` event. Waypoint 0.9 reloads the document when it doesn't recognize a history entry, and a reload stops the test run. The helper calls Waypoint's `useNavigate`, so the document stays alive.

Waypoint also keeps a page mounted, with its React state, when you navigate to the URL it already shows. To start every visit from scratch, `visit()` first passes through an empty page. Add that route to your root layout, in development only:

```ts
// routes.ts
const testRoutes = process.env.NODE_ENV === 'development' ? [route('__test/blank', './twd-tests/blank.tsx')] : []

export const routes = defineRoutes([
  layout('./routes/layout.tsx', [
    // your routes
    ...testRoutes,
  ]),
])
```

### 4. Reset state between tests

```ts
beforeEach(reset)
```

`reset()` clears both places where this app keeps state:

- **Database:** a `POST` to `/__test/reset` empties every table and loads the seed data again. The middleware in [`testing.server.ts`](./testing.server.ts) works only in development and is left out of production builds.
- **Redux store:** the `cleared` action in [`store.ts`](./store.ts) empties the list of viewed products.

The reset affects everyone who uses the database. To run tests in parallel, start one server for each run and give each its own file with `DATABASE_FILE`.

## Code coverage for loaders and actions

One run measures the browser code and the server code: loaders, actions, middleware and `.server.ts` files. Stop `pnpm dev` first, then start the server with coverage on:

```sh
pnpm dev:ci
```

In a second terminal, run the tests and print the report:

```sh
pnpm test:ci
pnpm collect:coverage:server
pnpm collect:coverage:text
```

Use `pnpm collect:coverage:html` for a report you can browse in `coverage/index.html`. These are the results for the 19 tests in this repository:

| Counted code | Lines covered |
| --- | --- |
| Browser only | 42.16% |
| Browser and server | 95.43% |

The report also shows what is missing. For example, no test makes the reviews fail to load or adds an unknown product.

### How it works

`vite-plugin-istanbul` skips server code, and it runs after Waypoint has split each route into a server part and a browser part. The small Vite plugin in [`coverage.server.ts`](./coverage.server.ts) adds the counters before that split, so both sides count the same lines:

1. `twd-cli` saves the browser counters.
2. In development, Vite runs your loaders and actions in its own process. The plugin serves those counters at `/__test/coverage`, and `collect:coverage:server` saves them.
3. `nyc` adds both files together.

Server counters keep adding up until the server stops, so restart `pnpm dev:ci` when you want fresh numbers. The plugin is never part of a production build.

## Continuous integration

[`.github/workflows/ci.yml`](./.github/workflows/ci.yml) runs on every push and pull request to `main`. It lints the tests, checks the types, builds the app and runs the tests with the `twd-cli` GitHub Action. The run page shows the test results and the combined coverage, and you can download both reports.

[`.github/workflows/twd-record.yml`](./.github/workflows/twd-record.yml) records videos. Add the `record` label to a pull request and it comments a link to one video for each test the branch added. Create that label in your repository first.

This one was recorded in [pull request #1](https://github.com/BRIKEV/twd-redux-waypoint/pull/1):

![Recorded TWD test: the checkout form shows its errors and keeps what the customer typed](./docs/recorded-test-shipping-errors.gif)

`pnpm lint:twd` finds common mistakes, such as a missing `await` or a forgotten `it.only`, without opening a browser.

## Versions

Tested with Redux Waypoint 0.9.0, `twd-js` 1.16.1, `twd-cli` 1.15.0, React 19.3 and Vite 8.4. Waypoint is still below 1.0, so a later version may change the behavior described here.

## Credits

The store comes from the official [Redux Waypoint](https://github.com/reduxjs/redux-waypoint) storefront tutorial, used under the [MIT license](./LICENSE). This repository adds the TWD setup, tests and coverage. It is not an official Redux project.
