import { useEffect, useState, type Dispatch, type SetStateAction } from 'react'

/**
 * useState that survives page navigation: filters, search and form drafts are kept in
 * sessionStorage (per tab, gone when the tab closes). `key = null` disables persistence.
 * Never store secrets (passwords) here.
 */
export function useDraft<T>(key: string | null, initial: T | (() => T)): [T, Dispatch<SetStateAction<T>>, () => void] {
  const k = key && `draft:${key}`
  const init = () => (typeof initial === 'function' ? (initial as () => T)() : initial)
  const [value, setValue] = useState<T>(() => {
    const raw = k ? sessionStorage.getItem(k) : null
    if (raw !== null) {
      try {
        return JSON.parse(raw) as T
      } catch {
        /* corrupt draft: fall back to the initial value */
      }
    }
    return init()
  })
  useEffect(() => {
    if (k) sessionStorage.setItem(k, JSON.stringify(value))
  }, [k, value])
  const clear = () => {
    if (k) sessionStorage.removeItem(k)
    setValue(init())
  }
  return [value, setValue, clear]
}
