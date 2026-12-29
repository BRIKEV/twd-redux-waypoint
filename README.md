# Redux Waypoint testing with TWD

A working example of how to test a [Redux Waypoint](https://waypoint.reduxjs.org/) app in the browser with [TWD (Test While Developing)](https://twd.dev). The tests run in a sidebar next to your app and use the real loaders, actions, middleware and sessions. No request is mocked.

TWD is a test runner that lives in the page during development. You write tests with [Testing Library](https://testing-library.com/docs/queries/about/) queries, run them from the sidebar, and run the same files headlessly in CI.

![TWD sidebar next to a Redux Waypoint store: a test sees a coupon rejected at checkout, adds a second daypack and gets the discount, and then all eleven tests run and pass](./docs/twd-redux-waypoint-testing.gif)

| Step | What you get |
| --- | --- |
| [Run it](#run-it) | The sidebar next to the store, and the same tests in the terminal |
| [What is tested](#what-is-tested) | A test explained line by line |
| [Add TWD to your own Waypoint app](#add-twd-to-your-own-waypoint-app) | The four things a server-rendered Waypoint app needs |
| [Contract testing](#contract-testing) | Why there are no mocks to check, and what catches wrong data instead |
| [Code coverage](#code-coverage-for-loaders-and-actions) | One report for browser and server code |
| [Video of a test](#video-of-a-test) | A clip for whoever reviews your pull request |
| [Continuous integration](#continuous-integration) | Two GitHub Actions workflows |

## Run it

You need pnpm and Node.js 24.20 or newer in the 24.x line, or Node.js 26 or later.

```sh
pnpm install
pnpm dev
```

Open http://localhost:5190 and press **Run All** in the sidebar, or the play button next to one test. Set **Speed** to 300 or 600 ms to follow each step.

To run the same tests headlessly:

```sh
pnpm test:ci
```

`twd-cli` starts `pnpm dev:ci` when nothing is listening on port 5190, then stops that server when the run ends. If the app is already running, it uses that server and leaves it running.

Some useful options:

```sh
# Only the tests whose name matches
pnpm exec twd-cli run --test "places an order"

# Look for flaky tests: slow down the CPU and repeat
pnpm exec twd-cli run --cpu-throttle 6 --repeat 5
```

## Why TWD for Redux Waypoint

The official [testing guide](https://waypoint.reduxjs.org/docs/guides/testing/) covers unit tests for plain functions and `fetch` requests against a production build. For hydration, links and forms, it tells you to run the app in a browser, but it doesn't suggest a tool. TWD covers that part:

- **See every scenario.** Each test is listed next to your app. Run one and the app stays on the screen it reached, a bit like opening a story in Storybook, but with your real routes and data.
- **No rebuild.** Tests run on the dev server and reload when you edit them.
- **Fast.** The 11 tests here, including two full checkouts, take about 12 seconds.
- **Same tests in CI.** `twd-cli` runs them headlessly with no changes.
- **Coverage for both sides.** One report combines browser and server code.

The two approaches work well together. Keep unit tests for pure logic, and use requests to check status codes or pages without JavaScript.

## What is tested

The app is an outdoor equipment store with a catalog, cart, sign-in, checkout and orders. The tests are in [`storefront.twd.test.ts`](./twd-tests/storefront.twd.test.ts) and [`checkout-totals.twd.test.ts`](./twd-tests/checkout-totals.twd.test.ts).

| Test | Waypoint feature |
| --- | --- |
| Opens the catalog from the homepage | `Link` navigation and loaders |
| Adds a product and updates the cart count | Actions and revalidation of the parent layout |
| Starts each test with an empty cart | Session reset between tests |
| Remembers a viewed product | Your own Redux slice, read with `select` |
| Asks a signed-out customer to sign in | Route middleware and redirects |
| Places an order | Forms, sessions and the full checkout |
| Updates the total without losing the address | Actions that refresh the loader data while a form is half filled in |
| Rejects a coupon until the order is large enough | Validation issues and preserved form values |
| Stops the discount when the order gets too small | Totals worked out again by the loader |
| Keeps the quantity within the available stock | Action issues shown in one table row |
| Charges the discount and the delivery in the final order | The same totals on three routes |

At checkout, the customer edits the cart, picks a delivery option and adds a coupon next to the address form. The browser sends only those choices, and [`checkout.server.ts`](./checkout.server.ts) works out every amount. The demo coupons are `TRAIL10` (10% off) and `SUMMIT25` ($25 off orders from $150):

![Redux Waypoint checkout recorded by a TWD test: SUMMIT25 is rejected for a $79 order, a second daypack is added and the total drops from $158 to $133](./docs/checkout-coupon.gif)

A test reads like the steps a customer takes:

```ts
it('adds a product and updates the cart count in the header', async () => {
  // 1. Open the page. The real loader reads the product.
  await visit('/products/switchback-22')

  // 2. Use it as a person would. The real action changes the session.
  await userEvent.click(await screenDom.findByRole('button', { name: 'Add to cart' }))
  await screenDom.findByText('Added to cart.')

  // 3. Check the result. The header belongs to the parent layout, so its loader ran again.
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
    twd({
      testFilePattern: '/twd-tests/**/*.twd.test.ts',
      serviceWorker: false,
      search: true, // filter box
      pace: true, // speed selector
    }),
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

- **Server session:** a `POST` to `/__test/reset` signs the visitor out and empties the cart. The middleware in [`testing.server.ts`](./testing.server.ts) works only in development and is left out of production builds.
- **Redux store:** the `cleared` action in [`store.ts`](./store.ts) empties the list of viewed products.

The reset affects only the caller's session, so several test runs can share one server. If your app uses a shared database, reset its test data in the same endpoint and give each parallel run its own database.

## Contract testing

`twd-cli` can check every mock against an OpenAPI spec, so a mock cannot drift from the API. This repository has no contract, because it has no mocks: a contract here would report `Mocks validated: 0` and always pass.

Mocking the browser's requests would not help either. Loaders call their data sources on the server. What reaches the browser is the rendered result of the page, sent as a React Server Components stream (`text/x-component`), and an OpenAPI spec does not describe that.

Two other checks cover the same risk:

- **The tests use the real loaders and actions**, so there is no copy of the data to go out of date.
- **The types come from the loader.** `RouteProps<Module>` gives a route the exact type its loader returns, and CI runs `pnpm typecheck`.

Try it. In [`cart.server.ts`](./cart.server.ts), rename a field that `readCart` returns:

```diff
-      return { product, quantity, lineCents: product.priceCents * quantity }
+      return { product, quantity, totalCents: product.priceCents * quantity }
```

`pnpm typecheck` fails in every place that reads it, on the server and in the browser:

```
cart.server.ts(36,59): error TS2339: Property 'lineCents' does not exist on type '{ product: Product; quantity: number; totalCents: number; }'.
components/OrderSummary.tsx(11,40): error TS2339: Property 'lineCents' does not exist on type '{ product: Product; quantity: number; totalCents: number; }'.
routes/cart.tsx(29,30): error TS2339: Property 'lineCents' does not exist on type '{ product: Product; quantity: number; totalCents: number; }'.
routes/checkout.tsx(114,50): error TS2339: Property 'lineCents' does not exist on type '{ product: Product; quantity: number; totalCents: number; }'.
```

If your components also call a JSON API from the browser, turn the service worker on, mock those requests and add a contract for them. The [Vue example](https://github.com/BRIKEV/twd-vue-example) shows how, and the [documentation](https://twd.dev/contract-testing) explains the options.

## Code coverage for loaders and actions

One run measures the browser code and the server code: loaders, actions, middleware and `.server.ts` files. Stop `pnpm dev` first, then run the tests and print the report:

```sh
pnpm test:ci
pnpm collect:coverage:server
pnpm collect:coverage:text
```

`pnpm test:ci` starts `pnpm dev:ci`, which turns coverage on. The plugin serves the server counters at `/__test/coverage` and writes them to `.nyc_output/server.json` when that server stops.

Use `pnpm collect:coverage:html` for a report you can browse in `coverage/index.html`. These are the results for the 11 tests in this repository:

| Counted code | Lines covered |
| --- | --- |
| Browser only | 44.44% |
| Browser and server | 91.39% |

The report also shows what is missing. For example, no test signs out or changes a quantity on the cart page.

### How it works

`vite-plugin-istanbul` skips server code, and it runs after Waypoint has split each route into a server part and a browser part. The small Vite plugin in [`coverage.server.ts`](./coverage.server.ts) adds the counters before that split, so both sides count the same lines:

1. `twd-cli` saves the browser counters.
2. In development, Vite runs your loaders and actions in its own process. The plugin serves those counters at `/__test/coverage`, and `collect:coverage:server` saves them. If `twd-cli` already stopped the server, it reads the file the plugin wrote on shutdown.
3. `nyc` adds both files together.

Server counters keep adding up until the server stops, so restart `pnpm dev:ci` when you want fresh numbers. The plugin is never part of a production build.

## Video of a test

```sh
pnpm exec twd-cli run --record --test "places an order"
```

This needs [ffmpeg](https://ffmpeg.org/) 8 or later. You get one clip per test in `.twd/report/recordings/`, without the sidebar. The size and speed of the clips are under `record` in [`twd.config.json`](./twd.config.json).

In a pull request, add the `record` label. The recording workflow then records the tests the branch added and comments a link to the videos. See it in [#3](https://github.com/BRIKEV/twd-redux-waypoint/pull/3), which adds coupons and delivery options to the checkout.

## Continuous integration

[`.github/workflows/ci.yml`](./.github/workflows/ci.yml) runs on every push and pull request to `main`. It lints the tests, checks the types, builds the app and runs the tests with the `twd-cli` GitHub Action. `twd-cli` starts the dev server from `twd.config.json`. The run page shows the test results and the combined coverage, and you can download both reports.

[`.github/workflows/twd-record.yml`](./.github/workflows/twd-record.yml) records videos. It runs when a pull request gets the `record` label. Create that label in your repository first.

`pnpm lint:twd` finds common mistakes, such as a missing `await` or a forgotten `it.only`, without opening a browser.

## Versions

Tested with Redux Waypoint 0.9.0, `twd-js` 1.19.0, `twd-cli` 1.17.0, React 19.3 and Vite 8.4. Waypoint is still below 1.0, so a later version may change the behavior described here.

## Credits

The store comes from the official [Redux Waypoint](https://github.com/reduxjs/redux-waypoint) storefront tutorial, used under the [MIT license](./LICENSE). This repository adds the TWD setup, tests and coverage. It is not an official Redux project.

## Learn more

- [TWD documentation](https://twd.dev/)
- [Redux Waypoint documentation](https://waypoint.reduxjs.org/docs/)
- The same idea in other frameworks: [Vue](https://github.com/BRIKEV/twd-vue-example), [Solid](https://github.com/BRIKEV/twd-solid-example), [Angular](https://github.com/BRIKEV/twd-angular-example) and [VanJS](https://github.com/BRIKEV/twd-vanjs-example)
