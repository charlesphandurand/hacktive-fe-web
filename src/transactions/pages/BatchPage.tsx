import { ArrowRight, CalendarCheck, CheckCheck, Download, TrendingUp, Wallet } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Bar, CartesianGrid, Cell, ComposedChart, Line, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps } from 'recharts'
import type { NameType, ValueType } from 'recharts/types/component/DefaultTooltipContent'
import { PageHeader } from '../../components/layout/AppShell'
import { Button } from '../../components/ui/Button'
import { Card, CardHeader, KpiCard } from '../../components/ui/Card'
import { cn } from '../../components/ui/cn'
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/Feedback'
import { Input, Segmented, Select } from '../../components/ui/Form'
import { BillerAvatar } from '../../billers/components/BillerAvatar'
import { useOverview } from '../../dashboard/dashboard.queries'
import type { Overview, OverviewQuery } from '../../dashboard/dashboard.types'
import { BILLER_CATEGORIES, CATEGORY_COLOR, CATEGORY_LABEL } from '../../lib/constants'
import { downloadCsv, toCsv } from '../../lib/csv'
import { formatDateWIB, formatLongDateWIB, formatTimeWIB, shiftDate, todayWIB } from '../../lib/date'
import { formatIDR, formatIDRCompact, formatNumber, formatPercent, toDecimal } from '../../lib/money'
import type { BillerCategory } from '../../types/database.types'

type Period = 'today' | '7d' | '30d' | 'range'
const SLA = '98.5'
const COLOR = { success: '#70e1e5', failed: '#f15a24' }

function rangeFor(period: Exclude<Period, 'range'>): { fromDate: string; toDate: string } {
  const today = todayWIB()
  return { fromDate: period === 'today' ? today : shiftDate(today, period === '7d' ? -6 : -29), toDate: today }
}

const at = (date: string) => `${date}T12:00:00+07:00`

function periodLabel(q: { fromDate: string; toDate: string }) {
  return q.fromDate === q.toDate ? formatLongDateWIB(at(q.fromDate)) : `${formatDateWIB(at(q.fromDate))} – ${formatDateWIB(at(q.toDate))}`
}

function exportOverview(d: Overview) {
  const rows = [
    ['Batch & Recurring Analytics', `${d.fromDate} s.d. ${d.toDate}`, d.category ? CATEGORY_LABEL[d.category] : 'Semua kategori'],
    [],
    ['Ringkasan', 'Nilai'],
    ['Total transaksi', d.kpi.total],
    ['Sukses', d.kpi.success],
    ['Gagal', d.kpi.failed],
    ['Retry Queue', d.kpi.retry],
    ['Pending', d.kpi.pending],
    ['Success rate (%)', d.kpi.successRatePercent],
    ['Volume terselesaikan (Rp)', d.kpi.settledVolume],
    ['Fee-Based Income (Rp)', d.kpi.feeBasedIncome],
    [],
    ['Tanggal', 'Sukses', 'Gagal + retry'],
    ...d.trend.map((t) => [t.date, t.success, t.failed]),
    [],
    ['Kategori', 'Transaksi'],
    ...d.categories.map((c) => [CATEGORY_LABEL[c.category], c.total]),
    [],
    ['Top biller', 'Kategori', 'Terjadwal', 'Sukses', 'Gagal', 'Retry', 'Success rate (%)'],
    ...d.topBillers.map((b) => [b.displayName, CATEGORY_LABEL[b.category], b.total, b.success, b.failed, b.retry, b.successRatePercent]),
  ]
  downloadCsv(`batch-analytics_${d.fromDate}_${d.toDate}${d.category ? `_${d.category.toLowerCase()}` : ''}.csv`, toCsv(rows))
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

export default function BatchPage() {
  const [period, setPeriod] = useState<Period>('today')
  const [custom, setCustom] = useState(() => rangeFor('7d'))
  const [category, setCategory] = useState<BillerCategory | ''>('')

  const rangeError = period === 'range' && (!custom.fromDate || !custom.toDate || custom.fromDate > custom.toDate) ? 'Tanggal mulai harus sebelum tanggal akhir' : undefined
  const dates = period === 'range' ? custom : rangeFor(period)
  const q: OverviewQuery = { ...dates, category: category || undefined }
  const query = useOverview(q, !rangeError)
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
            Eksekusi autodebet harian · {periodLabel(dates)} · batch 05:15 WIB
            {query.dataUpdatedAt > 0 && (
              <span className="inline-flex items-center gap-1 font-semibold text-success" title="Data diperbarui otomatis tiap 15 detik">
                · <span className="size-1.5 animate-pulse rounded-full bg-success" /> Live {formatTimeWIB(new Date(query.dataUpdatedAt))}
              </span>
            )}
          </span>
        }
        actions={
          <>
            <Segmented
              label="Periode"
              value={period}
              onChange={setPeriod}
              options={[
                { value: 'today', label: 'Hari ini' },
                { value: '7d', label: '7 Hari' },
                { value: '30d', label: '30 Hari' },
                { value: 'range', label: 'Rentang' },
              ]}
            />
            <Select
              aria-label="Filter kategori"
              className="w-44"
              value={category}
              onChange={setCategory}
              placeholder="Semua kategori"
              options={BILLER_CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABEL[c] }))}
            />
            <Button variant="secondary" icon={<Download className="size-4" />} disabled={!d} onClick={() => d && exportOverview(d)}>
              Ekspor
            </Button>
          </>
        }
      />

      {period === 'range' && (
        <Card className="flex flex-wrap items-end gap-3 p-4">
          <label className="flex flex-col gap-1 text-xs font-bold">
            Dari
            <Input type="date" className="w-44" max={todayWIB()} value={custom.fromDate} onChange={(e) => setCustom((c) => ({ ...c, fromDate: e.target.value }))} aria-invalid={!!rangeError} />
          </label>
          <label className="flex flex-col gap-1 text-xs font-bold">
            Sampai
            <Input type="date" className="w-44" max={todayWIB()} value={custom.toDate} onChange={(e) => setCustom((c) => ({ ...c, toDate: e.target.value }))} aria-invalid={!!rangeError} />
          </label>
          {rangeError && (
            <p role="alert" className="pb-3 text-xs font-semibold text-brand-ink">
              {rangeError}
            </p>
          )}
        </Card>
      )}

      {query.isError && !d ? (
        <Card>
          <ErrorState error={query.error} onRetry={() => query.refetch()} />
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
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
                <KpiCard label={single ? 'Fee-Based Income hari ini' : 'Fee-Based Income periode'} value={formatIDRCompact(d.kpi.feeBasedIncome)} foot={formatIDR(d.kpi.feeBasedIncome, 0)} icon={<CalendarCheck />} color="yellow" />
              </>
            )}
          </div>

          <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
            <Card className="min-w-0 pb-4">
              <CardHeader
                title="Tren transaksi sukses vs gagal"
                subtitle={d ? `${d.trend.length} hari terakhir · ${formatDateWIB(at(d.trend[0].date))} – ${formatDateWIB(at(d.trend[d.trend.length - 1].date))}` : 'Memuat…'}
                action={
                  <span className="flex gap-3 text-xs font-semibold text-ink-2">
                    <span className="flex items-center gap-1.5">
                      <span className="size-2.5 rounded-[3px]" style={{ background: COLOR.success }} /> Sukses (kiri)
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="size-2.5 rounded-full" style={{ background: COLOR.failed }} /> Gagal + retry (kanan)
                    </span>
                  </span>
                }
              />
              <div className="h-60 px-2">
                {!d ? (
                  <Skeleton className="mx-3 h-full" />
                ) : (
                  <ResponsiveContainer>
                    <ComposedChart data={d.trend} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                      <CartesianGrid vertical={false} stroke="#f0f0f0" />
                      <XAxis dataKey="date" tickFormatter={(v: string) => (d.trend.length > 31 ? `${v.slice(8)}/${v.slice(5, 7)}` : v.slice(8))} tick={{ fontSize: 11, fill: '#8a8a8a' }} axisLine={false} tickLine={false} minTickGap={8} />
                      <YAxis yAxisId="ok" allowDecimals={false} tick={{ fontSize: 11, fill: '#8a8a8a' }} axisLine={false} tickLine={false} width={36} />
                      <YAxis yAxisId="bad" orientation="right" allowDecimals={false} tick={{ fontSize: 11, fill: '#8a8a8a' }} axisLine={false} tickLine={false} width={30} />
                      <Tooltip labelFormatter={(v) => formatDateWIB(at(String(v)))} formatter={(v, name) => [formatNumber(Number(v)), name === 'success' ? 'Sukses' : 'Gagal + retry']} />
                      <Bar yAxisId="ok" dataKey="success" fill={COLOR.success} radius={[4, 4, 0, 0]} maxBarSize={28} />
                      <Line yAxisId="bad" dataKey="failed" stroke={COLOR.failed} strokeWidth={2} dot={{ r: 3, fill: '#fff', strokeWidth: 2 }} />
                    </ComposedChart>
                  </ResponsiveContainer>
                )}
              </div>
            </Card>

            <Card className="pb-5">
              <CardHeader title="Distribusi per kategori" subtitle={single ? 'Transaksi terjadwal hari ini' : 'Transaksi terjadwal periode ini'} />
              {!d ? (
                <div className="px-5">
                  <Skeleton className="h-36" />
                </div>
              ) : pie.length === 0 ? (
                <EmptyState title="Belum ada transaksi" message="Belum ada transaksi pada periode dan kategori ini." />
              ) : (
                <div className="flex items-center gap-4 px-5">
                  <div className="relative size-[136px] shrink-0">
                    {/* Center label first in DOM and below the tooltip (z-0 vs z-10). */}
                    <div className="pointer-events-none absolute inset-0 z-0 flex flex-col items-center justify-center">
                      <span className="text-xl font-extrabold">{formatNumber(d.kpi.total)}</span>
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
                  <ul className="flex min-w-0 flex-1 flex-col gap-2 text-xs font-semibold">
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
              <EmptyState title="Belum ada transaksi" message="Biller teratas muncul setelah batch autodebet berjalan." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-[13px]">
                  <thead className="bg-canvas text-[11px] font-bold tracking-[0.44px] text-muted uppercase">
                    <tr className="h-9">
                      <th scope="col" className="w-10 px-4 text-left">#</th>
                      <th scope="col" className="px-4 text-left">Biller</th>
                      <th scope="col" className="px-4 text-left">Kategori</th>
                      <th scope="col" className="px-4 text-right">Terjadwal</th>
                      <th scope="col" className="px-4 text-right">Sukses</th>
                      <th scope="col" className="px-4 text-right">Gagal · Retry</th>
                      <th scope="col" className="px-4 text-right">Success rate</th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.topBillers.map((b, i) => {
                      const low = toDecimal(b.successRatePercent).lt(SLA)
                      return (
                        <tr key={b.billerId} className="h-11 border-t border-divider font-semibold">
                          <td className="px-4 text-muted">{i + 1}</td>
                          <td className="px-4">
                            <span className="flex items-center gap-2.5 font-bold">
                              <BillerAvatar category={b.category} size={26} /> {b.displayName}
                            </span>
                          </td>
                          <td className="px-4">{CATEGORY_LABEL[b.category]}</td>
                          <td className="px-4 text-right">{formatNumber(b.total)}</td>
                          <td className="px-4 text-right">{formatNumber(b.success)}</td>
                          <td className="px-4 text-right">
                            {formatNumber(b.failed)} · <span className={cn(b.retry > 0 && 'text-brand-ink')}>{formatNumber(b.retry)}</span>
                          </td>
                          <td className="px-4">
                            <span className="flex items-center justify-end gap-2.5">
                              <span className={cn('tabular-nums', low && 'text-brand-ink')}>{formatPercent(b.successRatePercent)}</span>
                              <span className="h-1.5 w-14 overflow-hidden rounded-full bg-track" aria-hidden>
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
