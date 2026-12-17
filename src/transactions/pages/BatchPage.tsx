import { ArrowRight, Banknote, CheckCheck, Download, FileSpreadsheet, FileText, Sheet, TrendingUp, Wallet } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { Bar, CartesianGrid, Cell, ComposedChart, Line, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps } from 'recharts'
import type { NameType, ValueType } from 'recharts/types/component/DefaultTooltipContent'
import { PageHeader } from '../../components/templates/AppShell'
import { Button } from '../../components/atoms/Button'
import { Card, CardHeader, KpiCard } from '../../components/molecules/Card'
import { cn } from '../../components/atoms/cn'
import { EmptyState, ErrorState, Skeleton } from '../../components/molecules/Feedback'
import { Segmented, Select } from '../../components/molecules/Form'
import { RowMenu } from '../../components/molecules/Menu'
import { RangeCalendar, type DateRange } from '../../components/molecules/RangeCalendar'
import { BillerAvatar } from '../../billers/components/BillerAvatar'
import { useOverview } from '../../dashboard/dashboard.queries'
import type { Overview, OverviewQuery } from '../../dashboard/dashboard.types'
import { BILLER_CATEGORIES, CATEGORY_COLOR, CATEGORY_LABEL } from '../../lib/constants'
import { exportCsv, exportPdf, exportXls, type Report } from '../../lib/report'
import { formatDateWIB, formatLongDateWIB, formatTimeWIB, shiftDate, todayWIB } from '../../lib/date'
import { formatIDR, formatIDRCompact, formatNumber, formatPercent, toDecimal } from '../../lib/money'
import { useDraft } from '../../lib/useDraft'
import { useAuthStore } from '../../stores/useAuthStore'
import type { BillerCategory } from '../../types/database.types'

type Period = 'today' | '7d' | '30d' | 'range'
const SLA = '98.5'
const COLOR = { success: '#70e1e5', failed: '#f15a24', retry: '#ffc634' }

function rangeFor(period: Exclude<Period, 'range'>): { fromDate: string; toDate: string } {
  const today = todayWIB()
  return { fromDate: period === 'today' ? today : shiftDate(today, period === '7d' ? -6 : -29), toDate: today }
}

const at = (date: string) => `${date}T12:00:00+07:00`

function periodLabel(q: { fromDate: string; toDate: string }) {
  return q.fromDate === q.toDate ? formatLongDateWIB(at(q.fromDate)) : `${formatDateWIB(at(q.fromDate))} – ${formatDateWIB(at(q.toDate))}`
}

/** Short label for the period tab so the header does not wrap: "10–12 Des", "28 Nov – 3 Des". */
function shortRangeLabel(q: { fromDate: string; toDate: string }) {
  const [d1, m1, y1] = formatDateWIB(at(q.fromDate)).split(' ')
  const [d2, m2, y2] = formatDateWIB(at(q.toDate)).split(' ')
  if (q.fromDate === q.toDate) return `${d1} ${m1}`
  if (y1 !== y2) return `${d1} ${m1} ${y1.slice(2)} – ${d2} ${m2} ${y2.slice(2)}`
  return m1 === m2 ? `${d1}–${d2} ${m2}` : `${d1} ${m1} – ${d2} ${m2}`
}

function overviewReport(d: Overview, printedBy: string): Report {
  const period = { fromDate: d.fromDate, toDate: d.toDate }
  return {
    title: 'Batch & Recurring Analytics',
    subtitle: `${periodLabel(period)} · ${d.category ? CATEGORY_LABEL[d.category] : 'Semua kategori'}`,
    filename: `batch-analytics_${d.fromDate}_${d.toDate}${d.category ? `_${d.category.toLowerCase()}` : ''}`,
    printedBy,
    sections: [
      {
        title: 'Ringkasan',
        columns: [{ label: 'Metrik' }, { label: 'Nilai' }],
        rows: [
          ['Total transaksi', formatNumber(d.kpi.total)],
          ['Sukses', formatNumber(d.kpi.success)],
          ['Gagal', formatNumber(d.kpi.failed)],
          ['Retry Queue', formatNumber(d.kpi.retry)],
          ['Pending', formatNumber(d.kpi.pending)],
          ['Success rate', formatPercent(d.kpi.successRatePercent)],
          ['Volume terselesaikan', formatIDR(d.kpi.settledVolume, 0)],
          ['Fee-Based Income', formatIDR(d.kpi.feeBasedIncome, 0)],
        ],
      },
      {
        title: 'Tren harian',
        columns: [{ label: 'Tanggal' }, { label: 'Sukses', kind: 'number' }, { label: 'Gagal', kind: 'number' }, { label: 'Retry', kind: 'number' }],
        rows: d.trend.map((t) => [formatDateWIB(at(t.date)), t.success, t.failed, t.retry]),
      },
      {
        title: 'Distribusi kategori',
        columns: [{ label: 'Kategori' }, { label: 'Transaksi', kind: 'number' }],
        rows: d.categories.map((c) => [CATEGORY_LABEL[c.category], c.total]),
      },
      {
        title: 'Top 5 biller',
        columns: [
          { label: 'Biller' },
          { label: 'Kategori' },
          { label: 'Terjadwal', kind: 'number' },
          { label: 'Sukses', kind: 'number' },
          { label: 'Gagal', kind: 'number' },
          { label: 'Retry', kind: 'number' },
          { label: 'Success rate', kind: 'percent' },
        ],
        rows: d.topBillers.map((b) => [b.displayName, CATEGORY_LABEL[b.category], b.total, b.success, b.failed, b.retry, b.successRatePercent]),
      },
    ],
  }
}

/** Donut tooltip: its own z-index keeps it above the center label. */
function CategoryTooltip({ active, payload }: TooltipContentProps<ValueType, NameType>) {
  if (!active || !payload?.length) return null
  const p = payload[0]
  return (
    <div className="rounded-xl bg-white px-3 py-2 text-xs font-bold shadow-pop ring-1 ring-line">
      <span className="mr-1.5 inline-block size-2.5 rounded-[3px] align-middle" style={{ background: p.payload.color }} />
      {p.name}: {formatNumber(Number(p.value))}
    </div>
  )
}

type Range = DateRange

/** "Rentang" popover: edits a draft, applies only a valid range, never pushes the page down. */
function RangePopover({ value, onApply, onClose }: { value: Range; onApply: (r: Range) => void; onClose: () => void }) {
  const [draft, setDraft] = useState(value)
  const ref = useRef<HTMLDivElement>(null)
  const error =
    !draft.fromDate || !draft.toDate || draft.fromDate > draft.toDate
      ? 'Tanggal mulai harus sebelum tanggal akhir'
      : shiftDate(draft.fromDate, 365) < draft.toDate
        ? 'Rentang maksimal 366 hari'
        : undefined

  useEffect(() => {
    const onDown = (e: MouseEvent) => !ref.current?.parentElement?.contains(e.target as Node) && onClose()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    const ac = new AbortController() // one abort() detaches every listener registered with its signal
    document.addEventListener('mousedown', onDown, { signal: ac.signal })
    document.addEventListener('keydown', onKey, { signal: ac.signal })
    return () => ac.abort()
  }, [onClose])

  return (
    <div ref={ref} role="dialog" aria-label="Pilih rentang tanggal" className="absolute top-11 left-0 z-30 flex w-[min(320px,calc(100vw-2rem))] flex-col gap-3 rounded-2xl bg-white p-4 shadow-pop ring-1 ring-line md:right-0 md:left-auto">
      <RangeCalendar value={draft} onChange={setDraft} max={todayWIB()} />
      <p className="rounded-xl bg-canvas px-3 py-2 text-xs font-semibold text-ink-2">
        {draft.fromDate === draft.toDate ? 'Pilih tanggal akhir, atau terapkan untuk satu hari.' : periodLabel(draft)}
      </p>
      {error && (
        <p role="alert" className="text-xs font-semibold text-brand-ink">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button variant="secondary" size="sm" onClick={onClose}>
          Batal
        </Button>
        <Button size="sm" disabled={!!error} onClick={() => onApply(draft)}>
          Terapkan
        </Button>
      </div>
    </div>
  )
}

export default function BatchPage() {
  const [period, setPeriod] = useDraft<Period>('batch:period', 'today')
  const [custom, setCustom] = useDraft<Range>('batch:range', () => rangeFor('7d'))
  const [rangeOpen, setRangeOpen] = useState(false)
  const [category, setCategory] = useDraft<BillerCategory | ''>('batch:category', '')
  const admin = useAuthStore((s) => s.admin)
  const printedBy = admin ? `${admin.fullName} (${admin.username})` : 'Admin'

  const dates = period === 'range' ? custom : rangeFor(period)
  const q: OverviewQuery = { ...dates, category: category || undefined }
  const query = useOverview(q)
  const d = query.data
  const slaOk = d ? toDecimal(d.kpi.successRatePercent).gte(SLA) : false
  const single = dates.fromDate === dates.toDate
  const pie = d?.categories.map((c) => ({ name: CATEGORY_LABEL[c.category], value: c.total, color: CATEGORY_COLOR[c.category] })) ?? []

  return (
    <>
      <PageHeader
        title="Batch & Recurring Analytics"
        subtitle={
          <span className="inline-flex flex-wrap items-center gap-x-1.5">
            {/* nowrap chunks: the line breaks only between parts, never inside a date */}
            <span className="whitespace-nowrap">{periodLabel(dates)} ·</span>
            <span className="whitespace-nowrap">batch 05:15 WIB</span>
            {query.dataUpdatedAt > 0 && (
              <span className="inline-flex items-center gap-1 font-semibold whitespace-nowrap text-success" title="Data diperbarui otomatis tiap 15 detik">
                · <span className="size-1.5 animate-pulse rounded-full bg-success" /> Live {formatTimeWIB(new Date(query.dataUpdatedAt))}
              </span>
            )}
          </span>
        }
        actions={
          <>
            <div className="relative w-full md:w-auto">
              <Segmented
                label="Periode"
                value={period}
                onChange={(p) => (p === 'range' ? setRangeOpen(true) : (setPeriod(p), setRangeOpen(false)))}
                options={[
                  { value: 'today', label: 'Hari ini' },
                  { value: '7d', label: '7 Hari' },
                  { value: '30d', label: '30 Hari' },
                  { value: 'range', label: period === 'range' ? shortRangeLabel(custom) : 'Rentang' },
                ]}
              />
              {rangeOpen && (
                <RangePopover
                  value={custom}
                  onClose={() => setRangeOpen(false)}
                  onApply={(r) => {
                    setCustom(r)
                    setPeriod('range')
                    setRangeOpen(false)
                  }}
                />
              )}
            </div>
            <Select
              aria-label="Filter kategori"
              className="min-w-0 flex-1 md:w-44 md:flex-none"
              value={category}
              onChange={setCategory}
              placeholder="Semua kategori"
              options={BILLER_CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABEL[c] }))}
            />
            <RowMenu
              label="Ekspor laporan"
              disabled={!d}
              trigger={
                <>
                  <Download /> Ekspor
                </>
              }
              items={[
                { label: 'Excel (.xls)', icon: <FileSpreadsheet />, onSelect: () => d && exportXls(overviewReport(d, printedBy)) },
                { label: 'CSV', icon: <Sheet />, onSelect: () => d && exportCsv(overviewReport(d, printedBy)) },
                { label: 'PDF / Cetak', icon: <FileText />, onSelect: () => d && exportPdf(overviewReport(d, printedBy)) },
              ]}
            />
          </>
        }
      />

      {query.isError && !d ? (
        <Card>
          <ErrorState error={query.error} onRetry={() => query.refetch()} />
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            {!d ? (
              Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[108px] rounded-card" />)
            ) : (
              <>
                <KpiCard
                  label={single ? 'Success rate hari ini' : 'Success rate periode'}
                  value={formatPercent(d.kpi.successRatePercent)}
                  foot={slaOk ? '● SLA ≥ 98,5% terpenuhi' : '● Di bawah SLA 98,5%'}
                  footTone={slaOk ? 'success' : 'danger'}
                  icon={<TrendingUp />}
                  color="teal"
                />
                <KpiCard label="Transaksi terjadwal" value={formatNumber(d.kpi.total)} foot={`${formatNumber(d.kpi.success)} sukses · ${formatNumber(d.kpi.retry)} antre · ${formatNumber(d.kpi.failed)} gagal`} icon={<CheckCheck />} color="lime" />
                <KpiCard label="Volume terselesaikan" value={formatIDRCompact(d.kpi.settledVolume)} foot={`${formatIDR(d.kpi.settledVolume, 0)} tuntas`} icon={<Wallet />} color="blue" />
                <KpiCard label={single ? 'Fee-Based Income hari ini' : 'Fee-Based Income periode'} value={formatIDRCompact(d.kpi.feeBasedIncome)} foot={formatIDR(d.kpi.feeBasedIncome, 0)} icon={<Banknote />} color="yellow" />
              </>
            )}
          </div>

          <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
            <Card className="min-w-0 pb-4">
              <CardHeader
                title="Tren transaksi sukses vs gagal"
                subtitle={d ? (single ? periodLabel(dates) : `${d.trend.length} hari · ${periodLabel(dates)}`) : 'Memuat…'}
                action={
                  <span className="flex gap-3 text-xs font-semibold text-ink-2">
                    <span className="flex items-center gap-1.5">
                      <span className="size-2.5 rounded-[3px]" style={{ background: COLOR.success }} /> Sukses
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="size-2.5 rounded-full" style={{ background: COLOR.failed }} /> Gagal
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="size-2.5 rounded-full" style={{ background: COLOR.retry }} /> Retry
                    </span>
                  </span>
                }
              />
              <div className="h-60 px-2">
                {!d ? (
                  <Skeleton className="mx-3 h-full" />
                ) : d.trend.every((t) => t.success + t.failed + t.retry === 0) ? (
                  <EmptyState title="Belum ada transaksi" message="Belum ada transaksi pada periode dan kategori ini." />
                ) : (
                  <ResponsiveContainer>
                    <ComposedChart data={d.trend} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                      <CartesianGrid vertical={false} stroke="#f0f0f0" />
                      <XAxis dataKey="date" tickFormatter={(v: string) => (d.trend.length > 31 ? `${v.slice(8)}/${v.slice(5, 7)}` : v.slice(8))} tick={{ fontSize: 11, fill: '#8a8a8a' }} axisLine={false} tickLine={false} minTickGap={8} />
                      {/* One shared axis: a second scale made 3 failures look taller than 80 successes. */}
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#8a8a8a' }} axisLine={false} tickLine={false} width={36} />
                      <Tooltip itemSorter={(i) => ['success', 'failed', 'retry'].indexOf(String(i.dataKey))} labelFormatter={(v) => formatDateWIB(at(String(v)))} formatter={(v, name) => [formatNumber(Number(v)), ({ success: 'Sukses', failed: 'Gagal', retry: 'Retry' } as Record<string, string>)[String(name)] ?? String(name)]} />
                      <Bar dataKey="success" fill={COLOR.success} radius={[4, 4, 0, 0]} maxBarSize={28} />
                      <Line dataKey="failed" stroke={COLOR.failed} strokeWidth={2} dot={{ r: 3, fill: '#fff', strokeWidth: 2 }} />
                      <Line dataKey="retry" stroke={COLOR.retry} strokeWidth={2} dot={{ r: 3, fill: '#fff', strokeWidth: 2 }} />
                    </ComposedChart>
                  </ResponsiveContainer>
                )}
              </div>
            </Card>

            <Card className="flex flex-col pb-5">
              <CardHeader title="Distribusi per kategori" subtitle={single ? 'Transaksi terjadwal hari ini' : 'Transaksi terjadwal periode ini'} />
              {!d ? (
                <div className="px-5">
                  <Skeleton className="h-36" />
                </div>
              ) : pie.length === 0 ? (
                <EmptyState title="Belum ada transaksi" message="Belum ada transaksi pada periode dan kategori ini." />
              ) : (
                <div className="flex flex-1 flex-wrap items-center justify-center gap-x-5 gap-y-4 px-5">
                  <div className="relative size-[136px] shrink-0">
                    {/* Center label first in DOM and below the tooltip (z-0 vs z-10). */}
                    <div className="pointer-events-none absolute inset-0 z-0 flex flex-col items-center justify-center">
                      <span className={cn('max-w-[84px] truncate font-extrabold tabular-nums', formatNumber(d.kpi.total).length > 5 ? 'text-base' : 'text-xl')} title={formatNumber(d.kpi.total)}>
                        {formatNumber(d.kpi.total)}
                      </span>
                      <span className="text-[10px] font-bold text-muted">transaksi</span>
                    </div>
                    <div className="relative z-10 size-full">
                      <ResponsiveContainer>
                        <PieChart>
                          <Pie data={pie} dataKey="value" nameKey="name" innerRadius={44} outerRadius={66} startAngle={90} endAngle={-270} strokeWidth={2}>
                            {pie.map((p) => (
                              <Cell key={p.name} fill={p.color} />
                            ))}
                          </Pie>
                          <Tooltip content={CategoryTooltip} wrapperStyle={{ zIndex: 20 }} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                  <ul className="flex min-w-[150px] flex-1 flex-col gap-2 text-xs font-semibold">
                    {pie.map((p) => (
                      <li key={p.name} className="flex items-center gap-2">
                        <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: p.color }} />
                        <span className="min-w-0 flex-1">{p.name}</span>
                        <b className="tabular-nums">{((p.value / d.kpi.total) * 100).toLocaleString('id-ID', { maximumFractionDigits: 1 })}%</b>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </Card>
          </div>

          <Card className="overflow-hidden">
            <CardHeader
              title={single ? 'Performa 5 biller terbesar hari ini' : 'Performa 5 biller terbesar'}
              action={
                <Link to="/admin/billers" className="flex items-center gap-1 text-[13px] font-bold text-brand-ink">
                  Lihat semua biller <ArrowRight className="size-4" />
                </Link>
              }
            />
            {!d ? (
              <div className="p-5 pt-0">
                <Skeleton className="h-40" />
              </div>
            ) : d.topBillers.length === 0 ? (
              <EmptyState title="Belum ada transaksi" message="Belum ada transaksi pada periode dan kategori ini." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-[13px] md:min-w-[720px]">
                  <thead className="bg-canvas text-[11px] font-bold tracking-[0.44px] text-muted uppercase">
                    <tr className="h-9">
                      <th scope="col" className="w-10 pr-2 pl-4 text-left">#</th>
                      <th scope="col" className="px-4 text-left">Biller</th>
                      <th scope="col" className="hidden px-4 md:table-cell text-left">Kategori</th>
                      <th scope="col" className="px-4 text-right">Terjadwal</th>
                      <th scope="col" className="hidden px-4 md:table-cell text-right">Sukses</th>
                      <th scope="col" className="hidden px-4 md:table-cell text-right">Gagal · Retry</th>
                      <th scope="col" className="hidden px-4 md:table-cell text-right" title="Belum dieksekusi (PENDING)">Proses</th>
                      <th scope="col" className="px-4 text-right">Success<span className="hidden md:inline"> rate</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.topBillers.map((b, i) => {
                      const low = toDecimal(b.successRatePercent).lt(SLA)
                      return (
                        <tr key={b.billerId} className="h-11 border-t border-divider font-semibold">
                          <td className="pr-2 pl-4 text-muted">{i + 1}</td>
                          <td className="px-2 py-2 md:px-4">
                            <span className="flex items-center gap-2.5 font-bold">
                              <BillerAvatar category={b.category} size={26} /> {b.displayName}
                            </span>
                          </td>
                          <td className="hidden px-4 md:table-cell">{CATEGORY_LABEL[b.category]}</td>
                          <td className="px-4 text-right">{formatNumber(b.total)}</td>
                          <td className="hidden px-4 md:table-cell text-right">{formatNumber(b.success)}</td>
                          <td className="hidden px-4 md:table-cell text-right">
                            <span className={cn(b.failed > 0 && 'font-bold text-danger')}>{formatNumber(b.failed)}</span> · <span className={cn(b.retry > 0 && 'font-bold text-danger')}>{formatNumber(b.retry)}</span>
                          </td>
                          {/* total also counts PENDING rows, which is why the rate can be < 100% with 0 · 0 */}
                          <td className="hidden px-4 text-right text-muted md:table-cell">{formatNumber(b.total - b.success - b.failed - b.retry)}</td>
                          <td className="px-4">
                            <span className="flex items-center justify-end gap-2.5">
                              <span className={cn('tabular-nums', low && 'text-brand-ink')}>{formatPercent(b.successRatePercent)}</span>
                              <span className="hidden h-1.5 w-14 overflow-hidden rounded-full bg-track sm:block" aria-hidden>
                                <span className={cn('block h-full rounded-full', low ? 'bg-brand' : 'bg-teal')} style={{ width: `${Math.min(100, Number(b.successRatePercent))}%` }} />
                              </span>
                            </span>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}
    </>
  )
}
