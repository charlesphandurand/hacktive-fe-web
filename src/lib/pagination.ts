export const PAGE_SIZES = [5, 10, 20, 50] as const

export const MOBILE_QUERY = '(max-width: 767px)'

/** Phones get shorter pages so the pager stays within a couple of scrolls. */
export function defaultPageSize(): number {
  return typeof window !== 'undefined' && window.matchMedia(MOBILE_QUERY).matches ? 5 : 10
}

/**
 * Page slots for the pager, always exactly min(totalPages, slots) long so the arrows never move.
 * null = ellipsis. slots must be odd and >= 5 (5 on phones, 7 on desktop).
 */
export function pageWindow(page: number, totalPages: number, slots = 7): (number | null)[] {
  const range = (from: number, n: number) => Array.from({ length: n }, (_, i) => from + i)
  if (totalPages <= slots) return range(1, totalPages)
  const side = slots - 2 // slots left after first/last
  const head = slots - 2 // pages before the trailing "… last"
  if (page <= Math.ceil(slots / 2)) return [...range(1, head), null, totalPages]
  if (page > totalPages - Math.ceil(slots / 2)) return [1, null, ...range(totalPages - head + 1, head)]
  const mid = side - 2 // pages around current between two ellipses
  return [1, null, ...range(page - Math.floor(mid / 2), mid), null, totalPages]
}
