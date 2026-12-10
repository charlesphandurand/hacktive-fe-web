import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { PageHeader } from '../../components/layout/AppShell'
import { Button } from '../../components/ui/Button'
import { Card, KpiCard } from '../../components/ui/Card'
import { QueryState, SkeletonBlock } from '../../components/ui/Feedback'
import { cn } from '../../components/ui/cn'
import { currentMonthWIB, formatMonthLabel, shiftMonth, todayWIB } from '../../lib/date'
import { formatIDR, formatIDRCompact } from '../../lib/money'
import { BillerAvatar } from '../../billers/components/BillerAvatar'
import { CalendarDays, Receipt, Wallet } from 'lucide-react'
import { useCalendar } from '../subscriptions.queries'

const WEEKDAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']

export default function CalendarPage() {
  const [month, setMonth] = useState(currentMonthWIB())
  const query = useCalendar(month)
  const today = todayWIB()

  const [y, m] = month.split('-').map(Number)
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate()
  const firstWeekday = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7 // Monday-first
  const cells = [...Array<null>(firstWeekday).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)]

  return (
    <>
      <PageHeader
        title="Kalender Tagihan"
        subtitle="Estimasi debet otomatis per tanggal jatuh tempo (WIB)."
        actions={
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" aria-label="Bulan sebelumnya" onClick={() => setMonth((v) => shiftMonth(v, -1))}>
              <ChevronLeft className="size-4" />
            </Button>
            <span className="min-w-36 text-center text-sm font-bold">{formatMonthLabel(month)}</span>
            <Button variant="secondary" size="sm" aria-label="Bulan berikutnya" onClick={() => setMonth((v) => shiftMonth(v, 1))}>
              <ChevronRight className="size-4" />
            </Button>
          </div>
        }
      />
      <QueryState query={query} loading={<SkeletonBlock rows={6} />}>
        {(cal) => {
          const byDay = new Map<number, typeof cal.items>()
          for (const it of cal.items) {
            const day = Number(it.effectiveDueDate.slice(8, 10))
            byDay.set(day, [...(byDay.get(day) ?? []), it])
          }
          return (
            <>
              <div className="grid gap-4 sm:grid-cols-3">
                <KpiCard label="Langganan aktif" value={cal.activeCount} icon={<CalendarDays />} color="lime" />
                <KpiCard label="Estimasi tagihan" value={formatIDRCompact(cal.totalEstimatedCommitment)} foot={formatIDR(cal.totalEstimatedCommitment)} icon={<Receipt />} color="teal" />
                <KpiCard label="Total + biaya" value={formatIDRCompact(cal.totalEstimatedWithFees)} foot={`biaya ${formatIDR(cal.totalEstimatedFees, 0)}`} icon={<Wallet />} color="yellow" />
              </div>

              {/* Desktop month grid */}
              <Card className="hidden overflow-hidden md:block">
                <div className="grid grid-cols-7 bg-canvas text-center text-[11px] font-bold text-muted uppercase">
                  {WEEKDAYS.map((d) => (
                    <div key={d} className="py-2">
                      {d}
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-7">
                  {cells.map((day, i) => {
                    const iso = day ? `${month}-${String(day).padStart(2, '0')}` : ''
                    const items = day ? (byDay.get(day) ?? []) : []
                    return (
                      <div key={i} className={cn('min-h-24 border-t border-r border-divider p-1.5', !day && 'bg-canvas/60')}>
                        {day && (
                          <>
                            <span className={cn('inline-flex size-6 items-center justify-center rounded-full text-xs font-bold', iso === today && 'bg-lime')}>{day}</span>
                            <ul className="mt-1 flex flex-col gap-1">
                              {items.map((it) => (
                                <li key={it.mandateId}>
                                  <Link to={`/app/subscriptions/${it.mandateId}`} className="block truncate rounded-md bg-teal-soft px-1.5 py-0.5 text-[11px] font-semibold hover:bg-teal">
                                    {it.displayName} · {formatIDRCompact(it.estimatedTotal)}
                                  </Link>
                                </li>
                              ))}
                            </ul>
                          </>
                        )}
                      </div>
                    )
                  })}
                </div>
              </Card>

              {/* Mobile agenda list */}
              <Card className="md:hidden">
                {cal.items.length === 0 ? (
                  <p className="p-6 text-center text-sm text-muted">Tidak ada tagihan bulan ini.</p>
                ) : (
                  <ul className="divide-y divide-divider">
                    {cal.items.map((it) => (
                      <li key={it.mandateId}>
                        <Link to={`/app/subscriptions/${it.mandateId}`} className="flex items-center gap-3 p-4">
                          <BillerAvatar category={it.category} size={36} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-bold">{it.displayName}</span>
                            <span className="block text-xs text-muted">{it.effectiveDueDate}</span>
                          </span>
                          <span className="text-sm font-extrabold">{formatIDR(it.estimatedTotal, 0)}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </>
          )
        }}
      </QueryState>
    </>
  )
}
