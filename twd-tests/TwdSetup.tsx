import { useNavigate } from '@reduxjs/waypoint'
import { useEffect } from 'react'
import { useDispatch } from 'react-redux'

import { cleared } from '../store'

declare global {
  interface Window {
    waypointTest?: { navigate: (url: string) => void; clearStore: () => void }
  }
}

/** Development only. Render it once, in the root layout. */
export default function TwdSetup() {
  const navigate = useNavigate()
  const dispatch = useDispatch()

  // twd.visit() reloads the document in Waypoint, which would stop the run. Let tests use the router instead.
  useEffect(() => {
    window.waypointTest = {
      navigate: (url) => navigate(url),
      clearStore: () => dispatch(cleared()),
    }
  }, [navigate, dispatch])

  // Waypoint renders its own HTML, so the twd() plugin cannot inject its script. Load it after hydration, because
  // the sidebar adds margins to <html> and React would report a mismatch.
  useEffect(() => {
    if (document.querySelector('script[data-twd]')) return
    const script = document.createElement('script')
    script.type = 'module'
    script.src = '/@id/virtual:twd/init'
    script.dataset.twd = ''
    document.head.append(script)
  }, [])

  return null
}
