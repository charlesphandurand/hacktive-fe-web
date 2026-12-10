import { toastSuccess } from '../../stores/useUiStore'
import { BadgePercent, Download, Fingerprint, TrendingUp, Users, Wallet } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Bar, CartesianGrid, Cell, ComposedChart, Line, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { PageHeader } from '../../components/layout/AppShell'
import { Button } from '../../components/ui/Button'
import { Card, CardHeader, KpiCard } from '../../components/ui/Card'
import { DataTable, type Column } from '../../components/ui/DataTable'
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/Feedback'
import { Segmented, Select } from '../../components/ui/Form'
import { BILLER_CATEGORIES, CATEGORY_COLOR, CATEGORY_LABEL } from '../../lib/constants'
import { shiftDate, todayWIB } from '../../lib/date'
import { formatIDR, formatIDRCompact, formatNumber, formatPercent, moneyToChartNumber, toDecimal } from '../../lib/money'
import { BillerAvatar } from '../../billers/components/BillerAvatar'
import type { BillerCategory } from '../../types/database.types'
import type { BillerPerformance, FbiGranularity } from '../../types/feature.types'
import { useBillerAnalytics, useExportCsv, useFbiSummary, useMandateKpis } from '../analytics.queries'

type Range = '7' | '30' | '90' | '365'

const columns: Column<BillerPerformance>[] = [
  {
    key: 'biller',
    header: 'Biller',
    sortValue: (b) => b.displayName,
    mobileHidden: true,
    cell: (b) => (
      <span className="flex items-center gap-2.5">
        <BillerAvatar category={b.category} /> <b>{b.displayName}</b>
      </span>
    ),
  },
  { key: 'cat', header: 'Kategori', cell: (b) => CATEGORY_LABEL[b.category] },
  { key: 'mandates', header: 'Mandat aktif', align: 'right', sortValue: (b) => b.activeMandatesCount, cell: (b) => formatNumber(b.activeMandatesCount) },
  { key: 'tx', header: 'Transaksi', align: 'right', sortValue: (b) => b.totalTransactions, cell: (b) => formatNumber(b.totalTransactions) },
  { key: 'fail', header: 'Sukses · Gagal', align: 'right', cell: (b) => `${formatNumber(b.successfulDebits)} · ${formatNumber(b.failedDebits)}` },
  { key: 'vol', header: 'Volume', align: 'right', sortValue: (b) => moneyToChartNumber(b.totalVolumeRupiah), cell: (b) => formatIDRCompact(b.totalVolumeRupiah) },
  { key: 'fbi', header: 'FBI BNI', align: 'right', sortValue: (b) => moneyToChartNumber(b.bniFeeBasedIncome), cell: (b) => formatIDR(b.bniFeeBasedIncome, 0) },
  {
    key: 'rate',
    header: 'Success rate',
    align: 'right',
    sortValue: (b) => moneyToChartNumber(b.successRatePercent),
    cell: (b) => {
      const ok = toDecimal(b.successRatePercent).gte(98.5)
      return (
        <span className="flex items-center justify-end gap-2">
          <span className={ok ? '' : 'text-brand-ink'}>{formatPercent(b.successRatePercent)}</span>
          <span className="h-1.5 w-14 overflow-hidden rounded-full bg-track">
            <span className={`block h-full rounded-full ${ok ? 'bg-teal' : 'bg-brand'}`} style={{ width: `${Math.min(100, moneyToChartNumber(b.successRatePercent))}%` }} />
          </span>
        </span>
      )
    },
  },
]

export default function AnalyticsPage() {
  const [range, setRange] = useState<Range>('30')
  const [granularity, setGranularity] = useState<FbiGranularity>('daily')
  const [category, setCategory] = useState<BillerCategory | ''>('')
  const dates = useMemo(() => {
    const toDate = todayWIB()
    return { fromDate: shiftDate(toDate, -(Number(range) - 1)), toDate }
  }, [range])

  const fbi = useFbiSummary({ ...dates, granularity })
  const billers = useBillerAnalytics({ ...dates, category: category || undefined })
  const kpis = useMandateKpis()
  const exportCsv = useExportCsv()

  const series = (fbi.data?.series ?? []).map((s) => ({
    period: granularity === 'daily' ? s.period.slice(5) : s.period,
    fbi: moneyToChartNumber(s.feeBasedIncome),
    debits: s.successfulDebits,
  }))
  const s = fbi.data?.summary

  return (
    <>
      <PageHeader
        title="Executive Dashboard · Fee-Based Income"
        subtitle={`Periode ${dates.fromDate} – ${dates.toDate} (WIB)`}
        actions={
          <>
            <Segmented
              label="Rentang waktu"
              value={range}
              onChange={(r) => {
                setRange(r)
                if (r === '365') setGranularity('monthly')
              }}
              options={[
                { value: '7', label: '7 Hari' },
                { value: '30', label: '30 Hari' },
                { value: '90', label: '90 Hari' },
                { value: '365', label: '12 Bulan' },
              ]}
            />
            <Button variant="secondary" icon={<Download className="size-4" />} loading={exportCsv.isPending} onClick={() => exportCsv.mutate(dates, { onSuccess: (r) => toastSuccess('CSV diunduh', r.filename) })}>
              Ekspor CSV
            </Button>
          </>
        }
      />

      {fbi.isError ? (
        <Card>
          <ErrorState error={fbi.error} onRetry={() => fbi.refetch()} />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {!s ? (
            Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[108px] rounded-card" />)
          ) : (
            <>
              <KpiCard label="Total Fee-Based Income" value={formatIDRCompact(s.totalFeeBasedIncome)} foot={formatIDR(s.totalFeeBasedIncome)} icon={<Wallet />} color="yellow" />
              <KpiCard label="Volume autodebet" value={formatIDRCompact(s.totalVolumeRupiah)} foot={`${formatNumber(s.successfulDebits)} debet sukses`} icon={<TrendingUp />} color="blue" />
              <KpiCard label="Success rate" value={formatPercent(s.successRatePercent)} foot={`${formatNumber(s.failedDebits)} gagal · ${formatNumber(s.retryQueueDebits)} retry`} footTone={toDecimal(s.successRatePercent).gte(98.5) ? 'success' : 'danger'} icon={<BadgePercent />} color="teal" />
              <KpiCard label="Total transaksi" value={formatNumber(s.totalTransactions)} foot={`Granularitas ${granularity === 'daily' ? 'harian' : 'bulanan'}`} icon={<TrendingUp />} color="lime" />
            </>
          )}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
        <Card>
          <CardHeader
            title="Tren FBI & debet sukses"
            subtitle="Batang: FBI (Rp) · garis: debet sukses"
            action={<Segmented label="Granularitas" value={granularity} onChange={setGranularity} options={[{ value: 'daily', label: 'Harian' }, { value: 'monthly', label: 'Bulanan' }]} />}
          />
          <div className="h-64 px-2 pb-4">
            {fbi.isPending ? (
              <Skeleton className="mx-3 h-full" />
            ) : series.length === 0 ? (
              <EmptyState title="Belum ada transaksi pada periode ini" />
            ) : (
              <ResponsiveContainer>
                <ComposedChart data={series} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="#f0f0f0" />
                  <XAxis dataKey="period" tick={{ fontSize: 10, fill: '#8a8a8a' }} tickLine={false} axisLine={false} />
                  <YAxis yAxisId="l" tick={{ fontSize: 10, fill: '#8a8a8a' }} tickLine={false} axisLine={false} tickFormatter={(v: number) => formatIDRCompact(String(v)).replace('Rp', '')} />
                  <YAxis yAxisId="r" orientation="right" tick={{ fontSize: 10, fill: '#b8380a' }} tickLine={false} axisLine={false} />
                  <Tooltip formatter={(v, name) => (name === 'fbi' ? [formatIDR(String(v), 0), 'FBI'] : [formatNumber(Number(v)), 'Debet sukses'])} />
                  <Bar yAxisId="l" dataKey="fbi" fill="#70e1e5" radius={[6, 6, 0, 0]} />
                  <Line yAxisId="r" dataKey="debits" stroke="#f15a24" strokeWidth={2} dot={{ r: 3, fill: '#fff', strokeWidth: 2 }} />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        <Card className="pb-4">
          <CardHeader title="FBI per kategori" subtitle="Kontribusi fee BNI" />
          {billers.isPending ? (
            <div className="px-5">
              <Skeleton className="h-36" />
            </div>
          ) : billers.isError ? (
            <ErrorState error={billers.error} onRetry={() => billers.refetch()} />
          ) : billers.data.byCategory.length === 0 ? (
            <EmptyState title="Belum ada data kategori" />
          ) : (
            <div className="flex items-center gap-4 px-5">
              <div className="size-[140px] shrink-0">
                <ResponsiveContainer>
                  <PieChart>
                    <Pie data={billers.data.byCategory.map((c) => ({ name: CATEGORY_LABEL[c.category], value: moneyToChartNumber(c.bniFeeBasedIncome), color: CATEGORY_COLOR[c.category] }))} dataKey="value" innerRadius={44} outerRadius={66} strokeWidth={2}>
                      {billers.data.byCategory.map((c) => (
                        <Cell key={c.category} fill={CATEGORY_COLOR[c.category]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v) => formatIDR(String(v), 0)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="flex flex-1 flex-col gap-1.5 text-xs font-semibold">
                {billers.data.byCategory.map((c) => (
                  <li key={c.category} className="flex items-center gap-2">
                    <span className="size-2.5 rounded-[3px]" style={{ background: CATEGORY_COLOR[c.category] }} />
                    <span className="flex-1">{CATEGORY_LABEL[c.category]}</span>
                    <b>{formatIDRCompact(c.bniFeeBasedIncome)}</b>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {kpis.isPending ? (
          Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-[108px] rounded-card" />)
        ) : kpis.isError ? (
          <Card className="sm:col-span-3">
            <ErrorState error={kpis.error} onRetry={() => kpis.refetch()} />
          </Card>
        ) : (
          <>
            <KpiCard label="Nasabah aktif" value={formatNumber(kpis.data.totalActiveCustomers)} foot={`${formatNumber(kpis.data.customersWithOver3Mandates)} punya > 3 mandat (${formatPercent(kpis.data.over3MandatesAdoptionPercent)})`} icon={<Users />} color="teal" />
            <KpiCard
              label="Status mandat"
              value={formatNumber(kpis.data.mandatesByStatus.active)}
              foot={`aktif · ${formatNumber(kpis.data.mandatesByStatus.paused)} dijeda · ${formatNumber(kpis.data.mandatesByStatus.terminated)} berhenti`}
              icon={<TrendingUp />}
              color="lime"
            />
            <KpiCard label="Mandat terverifikasi biometrik" value={formatPercent(kpis.data.biometricVerifiedPercent)} foot="Diverifikasi via wondr Mobile" icon={<Fingerprint />} color="purple" />
          </>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-bold">Performa biller</h2>
        <Select aria-label="Filter kategori" value={category} onChange={(e) => setCategory(e.target.value as BillerCategory | '')} placeholder="Semua kategori" options={BILLER_CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABEL[c] }))} className="w-auto" />
      </div>
      <DataTable
        columns={columns}
        rows={billers.data?.byBiller}
        rowKey={(b) => b.billerId}
        isLoading={billers.isPending}
        error={billers.error}
        onRetry={() => billers.refetch()}
        mobileTitle={(b) => b.displayName}
        empty={{ title: 'Belum ada performa biller', message: 'Data muncul setelah ada transaksi pada periode terpilih.' }}
      />
    </>
  )
}
