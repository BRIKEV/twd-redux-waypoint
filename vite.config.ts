import { waypoint } from '@reduxjs/waypoint-vite'
import { twd, twdHmr } from 'twd-js/vite-plugin'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [
    waypoint(),
    // Tests run against the real server, so there is nothing for a mock service worker to intercept.
    twd({ testFilePattern: '/twd-tests/**/*.twd.test.ts', serviceWorker: false }),
    twdHmr(),
  ],
})
