# TWD Project Patterns

## Project Configuration

- **Framework**: React 19 with Redux Waypoint (SSR and React Server Components)
- **Vite base path**: /
- **Dev server port**: 5190
- **App URL**: http://localhost:5190
- **Dev command**: pnpm dev
- **Default branch**: main
- **Entry point**: none. Waypoint generates it; `twd-tests/TwdSetup.tsx` loads TWD from `routes/layout.tsx`
- **Public folder**: public
- **Type-check command**: pnpm typecheck
- **Test lint**: pnpm lint:twd
- **Closing run**: full suite

Use pnpm, never npm: mixing them breaks `node_modules`.

### Runner Commands

`twd-cli run` starts `pnpm dev:ci -- --strictPort` when port 5190 is free, and stops that server at the end. If the app is already running, it uses that server and leaves it running. `dev:ci` turns coverage on.

```bash
# Run all tests
pnpm test:ci

# Run specific tests by name (matches "suite > test", case-insensitive; repeatable)
pnpm exec twd-cli run --test "places an order"

# Only the tests this branch added or changed
pnpm exec twd-cli run --changed-since origin/main

# Look for flaky tests: slow down the CPU and repeat
pnpm exec twd-cli run --cpu-throttle 6 --repeat 5

# Record one clip per matched test (needs ffmpeg 8 or later)
pnpm exec twd-cli run --record --test "places an order"

# Lint TWD tests, applying the safe fixes (no dev server needed)
pnpm lint:twd --fix
```

Every run writes `.twd/report/`: `run.json` (the result), `summary.md` and `index.html`.

## This project differs from a standard TWD setup

- **Never call `twd.visit()`.** Waypoint reloads the document, which stops the run. Use `visit()` from `twd-tests/app.ts`.
- **Do not mock requests.** Loaders and actions run on the server, where the service worker can't reach them. It is
  turned off and there is no `mock-sw.js`. Tests use the real server.
- **There is no OpenAPI contract.** With no mocks there is nothing to validate. `pnpm typecheck` catches a loader and a
  component that disagree.
- **Tests live in `twd-tests/` and end in `.twd.test.ts`.** Other locations and `.tsx` files are not discovered.

## Standard Imports

```typescript
import { expect, screenDom, twd, userEvent } from 'twd-js'
import { beforeEach, describe, it } from 'twd-js/runner'

import { reset, visit } from './app'
```

## Standard beforeEach

```typescript
beforeEach(reset)
```

`reset()` signs the visitor out, empties the cart and clears the Redux store. The page shows the change on the next
`visit()`. When you add server state or a slice, clear it too: in `testing.server.ts` for the server, and in
`twd-tests/TwdSetup.tsx` for the store.

## Reading server data

The types and seed data are in `catalog.server.ts`, `session.server.ts`, `checkout.server.ts` (delivery
options and coupons), `orders.server.ts` and `shipping.ts`. Read them for product IDs, prices, stock and validation
messages. Never import a `.server.ts` file from a test: Waypoint rejects it
in the browser.

## Auth

`routes/customer.tsx` protects these routes and redirects signed-out visitors to `/sign-in`. To sign in, open `/sign-in`
and click "Continue as Robin".

| Route | Also needs |
|-------|------------|
| `/account` | |
| `/checkout` | An item in the cart |
| `/review` | An item in the cart and a saved shipping address |
| `/orders/:orderId` | An order placed by the same customer |
