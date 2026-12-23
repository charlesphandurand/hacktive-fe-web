import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useRef, useState } from 'react'
import { formatMonthLabel, shiftDate, shiftMonth } from '../../lib/date'
import { cn } from '../atoms/cn'

export type DateRange = { fromDate: string; toDate: string }

const WEEKDAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']

/** YYYY-MM -> 42 YYYY-MM-DD cells (Monday first), padded with neighbouring-month days. */
function monthGrid(month: string): string[] {
  const first = `${month}-01`
  const [y, m] = month.split('-').map(Number)
  const offset = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7
  return Array.from({ length: 42 }, (_, i) => shiftDate(first, i - offset))
}

/**
 * Inline calendar (Tailwind, no native date input). Range: first click sets the start,
 * second click sets the end (swapped if earlier). `single`: every click sets one date (fromDate = toDate).
 * Dates outside `min`/`max` are disabled.
 * Clicking the month label switches to a month/year grid to jump without paging month by month.
 */
export function RangeCalendar({ value, onChange, min = '0000-01-01', max = '9999-12-31', single }: { value: DateRange; onChange: (r: DateRange) => void; min?: string; max?: string; single?: boolean }) {
  const [month, setMonth] = useState(() => value.toDate.slice(0, 7))
  const picking = useRef(false) // read only in pick(); no re-render needed
  const [months, setMonths] = useState(false)
  const year = month.slice(0, 4)
  const step = months ? 12 : 1
  const clamp = (m: string) => [[m, max.slice(0, 7)].sort()[0], min.slice(0, 7)].sort()[1]
  const pick = (day: string) => {
    if (single || !picking.current) onChange({ fromDate: day, toDate: day })
    else onChange(day < value.fromDate ? { fromDate: day, toDate: value.fromDate } : { fromDate: value.fromDate, toDate: day })
    picking.current = !single && !picking.current
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <button
          type="button"
          aria-label={months ? 'Tahun sebelumnya' : 'Bulan sebelumnya'}
          disabled={months ? year <= min.slice(0, 4) : month <= min.slice(0, 7)}
          onClick={() => setMonth(clamp(shiftMonth(month, -step)))}
          className="flex size-8 items-center justify-center rounded-full hover:bg-divider disabled:opacity-30 disabled:hover:bg-transparent"
        >
          <ChevronLeft className="size-4" />
        </button>
        <button type="button" aria-live="polite" aria-expanded={months} onClick={() => setMonths(!months)} className="rounded-full px-3 py-1 text-[13px] font-bold hover:bg-divider">
          {months ? year : formatMonthLabel(month)}
        </button>
        <button
          type="button"
          aria-label={months ? 'Tahun berikutnya' : 'Bulan berikutnya'}
          disabled={months ? year >= max.slice(0, 4) : month >= max.slice(0, 7)}
          onClick={() => setMonth(clamp(shiftMonth(month, step)))}
          className="flex size-8 items-center justify-center rounded-full hover:bg-divider disabled:opacity-30 disabled:hover:bg-transparent"
        >
          <ChevronRight className="size-4" />
        </button>
      </div>
      {months ? (
        <div role="grid" aria-label={year} className="grid grid-cols-3 gap-2">
          {MONTHS.map((label, i) => {
            const m = `${year}-${String(i + 1).padStart(2, '0')}`
            return (
              <button
                key={m}
                type="button"
                disabled={m > max.slice(0, 7) || m < min.slice(0, 7)}
                aria-pressed={m === month}
                onClick={() => (setMonth(m), setMonths(false))}
                className={cn('h-10 rounded-full text-[13px] font-semibold disabled:cursor-not-allowed disabled:text-line', m === month ? 'bg-ink font-bold text-white' : 'hover:bg-divider')}
              >
                {label}
              </button>
            )
          })}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-7 text-center text-[11px] font-bold text-subtle">
            {WEEKDAYS.map((w) => (
              <span key={w} className="py-1">
                {w}
              </span>
            ))}
          </div>
          <div role="grid" aria-label={formatMonthLabel(month)} className="grid grid-cols-7 gap-y-1">
            {monthGrid(month).map((day) => {
              const inMonth = day.startsWith(month)
              const edge = day === value.fromDate || day === value.toDate
              const between = day > value.fromDate && day < value.toDate
              return (
                <button
                  key={day}
                  type="button"
                  disabled={day > max || day < min}
                  aria-pressed={edge}
                  aria-label={day}
                  onClick={() => pick(day)}
                  className={cn(
                    'h-9 text-[13px] font-semibold tabular-nums disabled:cursor-not-allowed disabled:text-line',
                    !inMonth && 'text-subtle',
                    between ? 'bg-lime/40' : 'rounded-full',
                    edge ? 'rounded-full bg-ink font-bold text-white' : !between && 'hover:bg-divider',
                  )}
                >
                  {Number(day.slice(8))}
                </button>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}
