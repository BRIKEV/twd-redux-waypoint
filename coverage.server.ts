import type { Plugin } from 'vite'

import { createInstrumenter } from 'istanbul-lib-instrument'
import { mkdirSync, writeFileSync } from 'node:fs'
import { relative } from 'node:path'

function instrumenter(jsx: boolean) {
  return createInstrumenter({
    esModules: true,
    produceSourceMap: true,
    compact: false,
    preserveComments: true,
    coverageGlobalScope: 'globalThis',
    coverageGlobalScopeFunc: false,
    parserPlugins: jsx ? ['typescript', 'jsx'] : ['typescript'],
  })
}

/**
 * Waypoint rejects statements and mutations at the top level of a route, because it can't tell which side they belong
 * to. Rewrite Istanbul's output to the equivalent code that Waypoint accepts.
 */
function allowInRoutes(code: string) {
  let unused = 0
  return (
    code
      // The opening call only creates the counters. The first counter does that too.
      .replace(/^cov_\w+\(\);$/m, '')
      .replace(/cov_\w+\(\)\.[sfb]\[\d+\](?:\[\d+\])?\+\+/g, (counter) => `(() => ${counter})()`)
      // Nested code is indented, so a counter at the start of a line is a top-level statement.
      .replace(/^\(\(\) => cov_/gm, (start) => `const cov_unused_${unused++} = ${start}`)
  )
}

/**
 * Count what runs in the browser and on the server. It instruments the original source, before Waypoint splits a
 * route into its server and browser parts, so both sides report the same counters and nyc can add them up.
 */
export function coverage(): Plugin {
  const instrumenters = { ts: instrumenter(false), tsx: instrumenter(true) }
  let root = ''

  return {
    name: 'coverage',
    apply: 'serve',
    enforce: 'pre',

    configResolved(config) {
      root = config.root
    },

    transform(code, id) {
      const [file = ''] = id.split('?')
      const path = relative(root, file)
      if (!/^((routes|components)\/.+|[^/]+)\.tsx?$/.test(path)) return
      // Leave out the test support and the route list, which has no behavior of its own.
      if (['coverage.server.ts', 'testing.server.ts', 'routes.ts', 'vite.config.ts'].includes(path)) return

      const instrument = instrumenters[file.endsWith('.tsx') ? 'tsx' : 'ts']
      const instrumented = instrument.instrumentSync(code, file)
      return { code: allowInRoutes(instrumented), map: JSON.stringify(instrument.lastSourceMap()) }
    },

    /** Vite runs loaders, actions and server rendering in its own process, so their counters are on this global. */
    configureServer(server) {
      const coverageJson = () => JSON.stringify(Reflect.get(globalThis, '__coverage__') ?? {})

      // twd-cli stops this server when the run ends, so write the counters before they disappear.
      const persistCoverage = () => {
        mkdirSync('.nyc_output', { recursive: true })
        writeFileSync('.nyc_output/server.json', coverageJson())
      }

      server.middlewares.use('/__test/coverage', (_request, response) => {
        response.setHeader('Content-Type', 'application/json')
        response.end(coverageJson())
      })

      server.httpServer?.once('close', persistCoverage)
      process.once('SIGTERM', persistCoverage)
      process.once('SIGINT', persistCoverage)
    },
  }
}
