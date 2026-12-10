import { CalendarCheck, CheckCheck, RefreshCw, TrendingUp, Wallet } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import { PageHeader } from '../../components/layout/AppShell'
import { StatusBadge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card, CardHeader, KpiCard } from '../../components/ui/Card'
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/Feedback'
import { formatDateTimeWIB, formatLongDateWIB } from '../../lib/date'
import { formatIDR, formatIDRCompact, formatNumber, formatPercent, toDecimal } from '../../lib/money'
import { useSchedulerStatus } from '../../scheduler/scheduler.queries'
import { useBatchToday } from '../transactions.queries'

export default function BatchPage() {
  const batch = useBatchToday()
  const scheduler = useSchedulerStatus()
  const d = batch.data
  const slaOk = d ? toDecimal(d.slaSuccessRatePercent).gte('98.5') : false
  const pie = d
    ? [
        { name: 'Sukses', value: d.counts.success, color: '#70e1e5' },
        { name: 'Retry Queue', value: d.counts.retryQueue, color: '#f15a24' },
        { name: 'Gagal', value: d.counts.failed, color: '#b42318' },
        { name: 'Pending', value: d.counts.pending, color: '#deee59' },
      ].filter((x) => x.value > 0)
    : []
  const debit = scheduler.data?.lastRuns.DAILY_AUTO_DEBIT

  return (
    <>
      <PageHeader
        title="Batch & Recurring Analytics"
        subtitle={`Eksekusi autodebet harian · ${formatLongDateWIB(d?.businessDateWib ? `${d.businessDateWib}T12:00:00+07:00` : new Date())} · batch 05:15 WIB`}
        actions={
          <Button variant="secondary" icon={<RefreshCw className="size-4" />} onClick={() => (batch.refetch(), scheduler.refetch())} loading={batch.isFetching}>
            Muat ulang
          </Button>
        }
      />

      {batch.isError ? (
        <Card>
          <ErrorState error={batch.error} onRetry={() => batch.refetch()} />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {!d ? (
            Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[108px] rounded-card" />)
          ) : (
            <>
              <KpiCard label="Success rate hari ini" value={formatPercent(d.slaSuccessRatePercent)} foot={slaOk ? '● SLA ≥ 98,5% terpenuhi' : '● Di bawah SLA 98,5%'} footTone={slaOk ? 'success' : 'danger'} icon={<TrendingUp />} color="teal" />
              <KpiCard label="Transaksi terjadwal" value={formatNumber(d.counts.total)} foot={`${formatNumber(d.counts.success)} sukses · ${formatNumber(d.counts.retryQueue)} antre`} icon={<CheckCheck />} color="lime" />
              <KpiCard label="Volume terselesaikan" value={formatIDRCompact(d.totalVolumeSettled)} foot={`${formatIDR(d.totalVolumeSettled, 0)} tuntas`} icon={<Wallet />} color="blue" />
              <KpiCard label="Fee-Based Income hari ini" value={formatIDRCompact(d.totalBniFeeCollected)} foot={formatIDR(d.totalBniFeeCollected)} icon={<CalendarCheck />} color="yellow" />
            </>
          )}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
        <Card>
          <CardHeader title="Eksekusi batch terakhir" subtitle="DAILY_AUTO_DEBIT · cron 05:15 WIB" action={<Link to="/admin/scheduler" className="text-[13px] font-bold text-brand-ink">Buka Scheduler →</Link>} />
          {scheduler.isPending ? (
            <div className="p-5">
              <Skeleton className="h-32" />
            </div>
          ) : scheduler.isError ? (
            <ErrorState error={scheduler.error} onRetry={() => scheduler.refetch()} />
          ) : !debit ? (
            <EmptyState title="Belum ada batch dijalankan sejak server start" message="Batch otomatis berjalan 05:15 WIB, atau jalankan manual dari menu Scheduler." />
          ) : (
            <dl className="grid grid-cols-2 gap-3 p-5 pt-0 sm:grid-cols-4">
              {(
                [
                  ['Mandat eligible', formatNumber(debit.eligibleMandates)],
                  ['Sukses', formatNumber(debit.succeeded)],
                  ['Masuk retry', formatNumber(debit.queuedForRetry)],
                  ['Gagal', formatNumber(debit.failed)],
                  ['Sudah settle', formatNumber(debit.skippedAlreadySettled)],
                  ['Volume', formatIDRCompact(debit.totalVolumeSettled)],
                  ['FBI', formatIDRCompact(debit.totalBniFeeCollected)],
                  ['Dieksekusi', formatDateTimeWIB(debit.executedAt)],
                ] as const
              ).map(([k, v]) => (
                <div key={k} className="rounded-2xl bg-canvas p-3">
                  <dt className="text-[11px] font-semibold text-muted">{k}</dt>
                  <dd className="text-base font-extrabold">{v}</dd>
                </div>
              ))}
            </dl>
          )}
        </Card>

        <Card className="pb-4">
          <CardHeader title="Distribusi status" subtitle="Transaksi hari ini (WIB)" />
          {!d ? (
            <div className="px-5">
              <Skeleton className="h-36" />
            </div>
          ) : pie.length === 0 ? (
            <EmptyState title="Belum ada transaksi hari ini" />
          ) : (
            <div className="flex items-center gap-4 px-5">
              <div className="relative size-[140px] shrink-0">
                <ResponsiveContainer>
                  <PieChart>
                    <Pie data={pie} dataKey="value" innerRadius={44} outerRadius={66} startAngle={90} endAngle={-270} strokeWidth={2}>
                      {pie.map((p) => (
                        <Cell key={p.name} fill={p.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-lg font-extrabold">{formatNumber(d.counts.total)}</span>
                  <span className="text-[10px] font-bold text-muted">transaksi</span>
                </div>
              </div>
              <ul className="flex flex-1 flex-col gap-1.5 text-xs font-semibold">
                {pie.map((p) => (
                  <li key={p.name} className="flex items-center gap-2">
                    <span className="size-2.5 rounded-[3px]" style={{ background: p.color }} />
                    <span className="flex-1">{p.name}</span>
                    <b>{formatNumber(p.value)}</b>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>
      </div>

      {d && d.counts.retryQueue > 0 && (
        <Card className="flex flex-wrap items-center justify-between gap-3 bg-brand-soft/50 p-4">
          <p className="text-sm font-semibold">
            <StatusBadge status="RETRY_QUEUE" /> <b className="ml-2">{formatNumber(d.counts.retryQueue)} transaksi</b> tertahan dan butuh penanganan.
          </p>
          <Link to="/admin/retry-queue">
            <Button variant="danger" size="sm">
              Buka Retry Queue
            </Button>
          </Link>
        </Card>
      )}
    </>
  )
}
