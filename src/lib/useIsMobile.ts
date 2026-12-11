import { useSyncExternalStore } from 'react'
import { MOBILE_QUERY } from './pagination'

const mql = () => window.matchMedia(MOBILE_QUERY)

/** True below the md breakpoint (768px); follows window resizes. */
export function useIsMobile(): boolean {
  return useSyncExternalStore(
    (cb) => {
      const m = mql()
      m.addEventListener('change', cb)
      return () => m.removeEventListener('change', cb)
    },
    () => mql().matches,
  )
}
