import type { RequestMiddleware } from '@reduxjs/waypoint'

import { documentAttributes } from '@reduxjs/waypoint'

import { openSession } from './session.server'
import { resetSession } from './testing.server'

/** Tell screen readers which language to use for every page, including its title. */
export const middleware: RequestMiddleware[] = [
  openSession,
  resetSession,
  ({ context }) => {
    context.set(documentAttributes, { html: { lang: 'en' } })
  },
]
