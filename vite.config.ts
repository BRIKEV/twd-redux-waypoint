import { waypoint } from '@reduxjs/waypoint-vite'
import { twd, twdHmr } from 'twd-js/vite-plugin'
import { defineConfig } from 'vite'

import { coverage } from './coverage.server'

export default defineConfig({
  // twd.config.json points at this port, so never fall back to another one.
  server: {
    port: 5190,
    strictPort: true,
    // twd-cli writes its report here. Without this, each run reloads every open tab.
    watch: { ignored: ['**/.twd/**'] },
  },
  plugins: [
    waypoint(),
    // Tests run against the real server, so there is nothing for a mock service worker to intercept.
    twd({
      testFilePattern: '/twd-tests/**/*.twd.test.ts',
      serviceWorker: false,
      search: true, // filter box
      pace: true, // speed selector
    }),
    twdHmr(),
    // Counting slows the app a little, so do it only for `pnpm dev:ci` and in CI.
    !!process.env.CI && coverage(),
  ],
})
