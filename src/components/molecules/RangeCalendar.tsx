import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { formatMonthLabel, shiftDate, shiftMonth } from '../../lib/date'
import { cn } from '../atoms/cn'

export type DateRange = { fromDate: string; toDate: string }

const WEEKDAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']

/** YYYY-MM -> 42 YYYY-MM-DD cells (Monday first), padded with neighbouring-month days. */
function monthGrid(month: string): string[] {
  const first = `${month}-01`
  const [y, m] = month.split('-').map(Number)
  const offset = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7
  return Array.from({ length: 42 }, (_, i) => shiftDate(first, i - offset))
}

/**
 * Inline range calendar (Tailwind, no native date input). First click sets the start,
 * second click sets the end (swapped if earlier). Dates after `max` are disabled.
 */
export function RangeCalendar({ value, onChange, max }: { value: DateRange; onChange: (r: DateRange) => void; max: string }) {
  const [month, setMonth] = useState(value.toDate.slice(0, 7))
  const [picking, setPicking] = useState(false)
  const pick = (day: string) => {
    if (!picking) onChange({ fromDate: day, toDate: day })
    else onChange(day < value.fromDate ? { fromDate: day, toDate: value.fromDate } : { fromDate: value.fromDate, toDate: day })
    setPicking(!picking)
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <button type="button" aria-label="Bulan sebelumnya" onClick={() => setMonth(shiftMonth(month, -1))} className="flex size-8 items-center justify-center rounded-full hover:bg-divider">
          <ChevronLeft className="size-4" />
        </button>
        <span className="text-[13px] font-bold" aria-live="polite">
          {formatMonthLabel(month)}
        </span>
        <button
          type="button"
          aria-label="Bulan berikutnya"
          disabled={month >= max.slice(0, 7)}
          onClick={() => setMonth(shiftMonth(month, 1))}
          className="flex size-8 items-center justify-center rounded-full hover:bg-divider disabled:opacity-30 disabled:hover:bg-transparent"
        >
          <ChevronRight className="size-4" />
        </button>
      </div>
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
              disabled={day > max}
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
    </div>
  )
}
