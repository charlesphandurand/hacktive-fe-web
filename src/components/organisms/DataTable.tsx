import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Search } from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { PAGE_SIZES, pageWindow } from '../../lib/pagination'
import { useIsMobile } from '../../lib/useIsMobile'
import type { PaginationMeta } from '../../types/api.types'
import { cn } from '../atoms/cn'
import { EmptyState, ErrorState, Skeleton } from '../molecules/Feedback'
import { Select } from '../molecules/Form'

export interface Column<T> {
  key: string
  /** Text, or a control such as a select-all checkbox. */
  header: ReactNode
  cell: (row: T) => ReactNode
  align?: 'left' | 'right' | 'center'
  /** Enables client-side sort on the loaded page. */
  sortValue?: (row: T) => string | number
  className?: string
  /** Hide this column inside the mobile card view (e.g. checkbox/action columns). */
  mobileHidden?: boolean
}

export interface DataTableProps<T> {
  columns: Column<T>[]
  rows: T[] | undefined
  rowKey: (row: T) => string | number
  isLoading?: boolean
  error?: unknown
  onRetry?: () => void
  empty?: { title: string; message?: string; action?: ReactNode }
  meta?: PaginationMeta
  onPageChange?: (page: number) => void
  /** Shows the "per halaman" selector; the caller resets to page 1. */
  onLimitChange?: (limit: number) => void
  /** Unit in the pagination summary, e.g. "biller". */
  pageNoun?: string
  /** Debounced search box (300ms). */
  onSearch?: (q: string) => void
  searchPlaceholder?: string
  toolbar?: ReactNode
  rowClassName?: (row: T) => string | undefined
  /** Mobile card title cell. */
  mobileTitle?: (row: T) => ReactNode
  /** Extra action row on mobile cards. */
  mobileActions?: (row: T) => ReactNode
}

function useDebounced<T>(value: T, ms = 300): T {
  const [v, setV] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return v
}

const alignCls = { left: 'text-left', right: 'text-right', center: 'text-center' }

export function DataTable<T>(props: DataTableProps<T>) {
  const { columns, rows, rowKey, isLoading, error, onRetry, empty, meta, onPageChange, onLimitChange, pageNoun, onSearch, searchPlaceholder, toolbar, rowClassName, mobileTitle, mobileActions } = props
  const [q, setQ] = useState('')
  const debounced = useDebounced(q)
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 } | null>(null)

  useEffect(() => {
    onSearch?.(debounced)
    // onSearch identity is owned by the caller; only fire on debounced change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced])

  const sorted = useMemo(() => {
    if (!rows || !sort) return rows
    const col = columns.find((c) => c.key === sort.key)
    if (!col?.sortValue) return rows
    const get = col.sortValue
    return [...rows].sort((a, b) => (get(a) > get(b) ? sort.dir : get(a) < get(b) ? -sort.dir : 0))
  }, [rows, sort, columns])

  const toggleSort = (key: string) => setSort((s) => (s?.key === key ? (s.dir === 1 ? { key, dir: -1 } : null) : { key, dir: 1 }))

  const hasToolbar = onSearch || toolbar
  const showPager = meta && onPageChange && meta.totalPages > 0 && !isLoading && !error
  return (
    // Only the body is clipped: the pager's "per halaman" listbox must escape the card.
    <div className="rounded-card bg-surface shadow-card">
      <div className={cn('overflow-hidden', showPager ? 'rounded-t-card' : 'rounded-card')}>
      {hasToolbar && (
        <div className="flex flex-col gap-3 border-b border-divider p-4 sm:flex-row sm:items-center">
          {onSearch && (
            <label className="relative flex-1 sm:max-w-xs">
              <span className="sr-only">Cari</span>
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-subtle" />
              <input
                name="q"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={searchPlaceholder ?? 'Cari…'}
                className="h-10 w-full rounded-full bg-white pr-4 pl-10 text-[13px] font-medium ring-[1.5px] ring-inset ring-line focus:ring-teal focus:outline-none"
              />
            </label>
          )}
          {toolbar && <div className="flex flex-wrap items-center gap-2 sm:ml-auto">{toolbar}</div>}
        </div>
      )}

      {isLoading ? (
        <div className="flex flex-col gap-2 p-4" role="status" aria-label="Memuat data">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-11 w-full" />
          ))}
        </div>
      ) : error ? (
        <ErrorState error={error} onRetry={onRetry} />
      ) : !sorted || sorted.length === 0 ? (
        <EmptyState title={empty?.title ?? 'Belum ada data'} message={empty?.message} action={empty?.action} />
      ) : (
        <>
          {/* Desktop: multi-column table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-[13px]">
              <thead className="bg-canvas">
                <tr>
                  {columns.map((c) => (
                    <th key={c.key} scope="col" className={cn('h-9 px-3 text-[11px] font-bold tracking-[0.44px] whitespace-nowrap text-muted uppercase', alignCls[c.align ?? 'left'], c.className)}>
                      {c.sortValue ? (
                        <button type="button" onClick={() => toggleSort(c.key)} className="inline-flex items-center gap-1 uppercase hover:text-ink">
                          {c.header}
                          {sort?.key === c.key && (sort.dir === 1 ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />)}
                        </button>
                      ) : (
                        c.header
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sorted.map((row) => (
                  <tr key={rowKey(row)} className={cn('h-11 border-t border-divider', rowClassName?.(row))}>
                    {columns.map((c) => (
                      <td key={c.key} className={cn('px-3 py-2 font-semibold text-ink', alignCls[c.align ?? 'left'], c.className)}>
                        {c.cell(row)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile: card fallback */}
          <ul className="divide-y divide-divider md:hidden">
            {sorted.map((row) => (
              <li key={rowKey(row)} className={cn('flex flex-col gap-2.5 px-4 py-3', rowClassName?.(row))}>
                {(mobileTitle || mobileActions) && (
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1 text-sm font-bold">{mobileTitle?.(row)}</div>
                    {mobileActions && <div className="flex shrink-0 flex-wrap justify-end gap-2">{mobileActions(row)}</div>}
                  </div>
                )}
                <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
                  {columns
                    .filter((c) => !c.mobileHidden)
                    .map((c) => (
                      <div key={c.key} className="min-w-0">
                        <dt className="font-bold tracking-wide text-subtle uppercase text-[10px]">{c.header}</dt>
                        <dd className="font-semibold break-words text-ink">{c.cell(row)}</dd>
                      </div>
                    ))}
                </dl>
              </li>
            ))}
          </ul>
        </>
      )}
      </div>

      {showPager && (
        <Pagination meta={meta} onPageChange={onPageChange} onLimitChange={onLimitChange} noun={pageNoun} />
      )}
    </div>
  )
}

const pageBtn = 'flex h-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ring-[1.5px] ring-inset ring-line transition hover:bg-divider disabled:pointer-events-none disabled:opacity-40'

/**
 * Pager with a fixed number of page slots (7 desktop, 5 phone) of fixed width,
 * so the prev/next arrows stay put while paging.
 */
export function Pagination({
  meta,
  onPageChange,
  onLimitChange,
  noun = 'data',
}: {
  meta: PaginationMeta
  onPageChange: (p: number) => void
  onLimitChange?: (limit: number) => void
  noun?: string
}) {
  const mobile = useIsMobile()
  const from = meta.total === 0 ? 0 : (meta.page - 1) * meta.limit + 1
  const to = Math.min(meta.page * meta.limit, meta.total)
  const totalPages = Math.max(meta.totalPages, 1)
  return (
    <nav aria-label="Navigasi halaman" className="flex flex-col gap-3 border-t border-divider px-4 py-3 text-xs font-semibold text-muted md:flex-row md:items-center md:justify-between">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <span aria-live="polite">
          {from}–{to} dari {meta.total} {noun}
        </span>
        {onLimitChange && (
          <label className="flex items-center gap-2">
            <Select aria-label="Jumlah baris per halaman" dropUp className="w-[76px]" value={String(meta.limit)} onChange={(v) => onLimitChange(Number(v))} options={PAGE_SIZES.map((n) => ({ value: String(n), label: String(n) }))} />
            per halaman
          </label>
        )}
      </div>
      <div className="flex items-center justify-between gap-1.5 md:justify-end">
        <button type="button" aria-label="Halaman sebelumnya" disabled={meta.page <= 1} onClick={() => onPageChange(meta.page - 1)} className={cn(pageBtn, 'w-8')}>
          <ChevronLeft className="size-4" />
        </button>
        <div className="flex items-center gap-1.5">
          {pageWindow(meta.page, totalPages, mobile ? 5 : 7).map((p, i) =>
            p === null ? (
              <span key={`gap-${i}`} className="flex w-9 justify-center text-subtle" aria-hidden>
                …
              </span>
            ) : (
              <button
                key={p}
                type="button"
                aria-label={`Halaman ${p}`}
                aria-current={p === meta.page ? 'page' : undefined}
                onClick={() => onPageChange(p)}
                className={cn(pageBtn, 'w-9 tabular-nums', p === meta.page ? 'bg-lime text-ink ring-lime hover:bg-lime' : 'text-ink-2')}
              >
                {p}
              </button>
            ),
          )}
        </div>
        <button type="button" aria-label="Halaman berikutnya" disabled={meta.page >= totalPages} onClick={() => onPageChange(meta.page + 1)} className={cn(pageBtn, 'w-8')}>
          <ChevronRight className="size-4" />
        </button>
      </div>
    </nav>
  )
}
