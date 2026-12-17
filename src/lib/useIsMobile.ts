import { useSyncExternalStore } from 'react'
import { MOBILE_QUERY } from './pagination'

const mql = () => window.matchMedia(MOBILE_QUERY)

/** True below the md breakpoint (768px); follows window resizes. */
export function useIsMobile(): boolean {
  return useSyncExternalStore(
    (cb) => {
      const ac = new AbortController()
      mql().addEventListener('change', cb, { signal: ac.signal })
      return () => ac.abort()
    },
    () => mql().matches,
  )
}
