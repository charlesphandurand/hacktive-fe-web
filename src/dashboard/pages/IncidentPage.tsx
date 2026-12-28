import { ArrowRight, CheckCircle2, Pause, Power, RotateCw, ShieldCheck, WifiOff, Wrench } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useBillerById } from '../../billers/billers.queries'
import { BillerAvatar } from '../../billers/components/BillerAvatar'
import { BillerStatusModal } from '../../billers/components/BillerStatusModal'
import { PageHeader } from '../../components/templates/AppShell'
import { Badge } from '../../components/atoms/Badge'
import { Button } from '../../components/atoms/Button'
import { Card, CardHeader } from '../../components/molecules/Card'
import { cn } from '../../components/atoms/cn'
import { EmptyState, ErrorState, Skeleton } from '../../components/molecules/Feedback'
import { can } from '../../lib/constants'
import { formatTimeWIB } from '../../lib/date'
import { formatIDR, formatIDRCompact, formatNumber, formatPercent } from '../../lib/money'
import { useAuthStore } from '../../stores/useAuthStore'
import { toastSuccess } from '../../stores/useUiStore'
import { useProcessRetryQueue } from '../../transactions/transactions.queries'
import type { BillerStatus, TransactionStatus } from '../../types/database.types'
import { HealthBadge, LatencyText, RecoveryBadge } from '../components/HealthBits'
import { useBillerHealth, useIncident } from '../dashboard.queries'
import type { BillerHealth, Incident } from '../dashboard.types'

const ATTENTION = ['DEGRADED', 'MAINTENANCE', 'WASPADA'] as const
const RANK: Record<string, number> = { DEGRADED: 0, MAINTENANCE: 1, WASPADA: 2 }
const LAST_TX_LABEL: Record<TransactionStatus, string> = {
  SUCCESS: 'sukses',
  FAILED: 'gagal',
  RETRY_QUEUE: 'masuk Retry Queue',
  PENDING: 'pending',
}

function sinceLabel(iso: string) {
  const mins = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 60_000))
  const h = Math.floor(mins / 60)
  return `sejak ${formatTimeWIB(iso)} WIB · ${h > 0 ? `${h} jam ` : ''}${mins % 60} menit`
}

const seconds = (ms: number) => `${(ms / 1000).toLocaleString('id-ID', { maximumFractionDigits: 2 })} dtk`
const latencyLabel = (ms: number) => (ms >= 1000 ? seconds(ms) : `${formatNumber(ms)} ms`)

function headline(i: Incident['biller']) {
  if (i.health === 'DEGRADED') return `${i.displayName} mengalami gangguan koneksi`
  if (i.health === 'MAINTENANCE') return `${i.displayName} dalam maintenance`
  if (i.health === 'WASPADA') return i.isRecovering ? `${i.displayName} mulai pulih` : `${i.displayName} melambat`
  return i.isRecovering ? `${i.displayName} sudah pulih dan berjalan normal` : `${i.displayName} berjalan normal`
}

function LatencyCard({ data }: { data: Incident }) {
  const points = data.latency.map((p) => ({ t: formatTimeWIB(p.at), ms: p.p95Ms }))
  const peak = Math.max(0, ...data.latency.map((p) => p.p95Ms))
  const now = data.biller.latencyP95Ms
  const state =
    now === null
      ? null
      : now <= data.thresholdMs
        ? { tone: 'success' as const, label: data.biller.isRecovering ? 'Endpoint pulih' : 'Normal' }
        : peak > now * 2
          ? { tone: 'brand' as const, label: 'Pulih sebagian' }
          : { tone: 'brand' as const, label: 'Gangguan' }
  let endpoint = data.biller.endpointUrl
  try {
    const u = new URL(endpoint)
    endpoint = `${u.host}${u.pathname}`
  } catch {
    /* keep raw value */
  }
  return (
    <Card className="min-w-0 pb-4">
      <CardHeader title={`Latensi endpoint ${data.biller.displayName} (p95)`} subtitle={`Hari ini · ${points[0]?.t ?? '—'} – ${points.at(-1)?.t ?? '—'} WIB · ${endpoint}`} action={state && <Badge tone={state.tone} dot>{state.label}</Badge>} />
      {points.length === 0 ? (
        <EmptyState title="Tidak ada data latensi" message="Biller tidak aktif." />
      ) : (
        <div className="h-56 px-2">
          <ResponsiveContainer>
            <AreaChart data={points} margin={{ top: 10, right: 16, bottom: 0, left: 0 }}>
              <CartesianGrid vertical={false} stroke="#f0f0f0" />
              <XAxis dataKey="t" tick={{ fontSize: 11, fill: '#8a8a8a' }} axisLine={false} tickLine={false} minTickGap={40} />
              <YAxis tickFormatter={(v: number) => (v >= 1000 ? `${v / 1000} dtk` : `${v}`)} tick={{ fontSize: 11, fill: '#8a8a8a' }} axisLine={false} tickLine={false} width={56} />
              <Tooltip formatter={(v) => [latencyLabel(Number(v)), 'p95']} labelFormatter={(l) => `${l} WIB`} />
              <ReferenceLine y={data.thresholdMs} stroke="#137a47" strokeDasharray="4 4" label={{ value: `Normal ≤ ${data.thresholdMs} ms`, position: 'insideBottomRight', fontSize: 11, fill: '#137a47' }} />
              <Area dataKey="ms" type="monotone" stroke="#f15a24" strokeWidth={2} fill="#fdddcf" fillOpacity={0.6} dot={false} isAnimationActive={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  )
}

type HealthFilter = 'ALL' | (typeof ATTENTION)[number] | 'NORMAL'
const FILTER_LABEL: Record<HealthFilter, string> = { ALL: 'Semua', DEGRADED: 'Degraded', MAINTENANCE: 'Maintenance', WASPADA: 'Waspada', NORMAL: 'Normal' }

function StatusList({ health, selected, onSelect }: { health: BillerHealth[]; selected: number | null; onSelect: (id: number) => void }) {
  const [filter, setFilter] = useState<HealthFilter>('ALL')
  const attention = health
    .filter((h) => (ATTENTION as readonly string[]).includes(h.health))
    .sort((a, b) => RANK[a.health] - RANK[b.health] || Number(a.isRecovering) - Number(b.isRecovering))
  const normal = health.filter((h) => h.health === 'NORMAL').length
  const count = (f: HealthFilter) => (f === 'ALL' ? attention.length + normal : health.filter((h) => h.health === f).length)
  const rows = filter === 'ALL' ? attention : health.filter((h) => h.health === filter)
  return (
    <Card>
      <CardHeader title="Status biller" subtitle="Diperbarui tiap 10 detik" />
      {/* Wrapping chips instead of Segmented: the 340px desktop column would force a horizontal scrollbar */}
      <div role="radiogroup" aria-label="Filter status biller" className="flex flex-wrap gap-1.5 px-5 pb-3">
        {(Object.keys(FILTER_LABEL) as HealthFilter[]).map((f) => (
          <button
            key={f}
            type="button"
            role="radio"
            aria-checked={f === filter}
            onClick={() => setFilter(f)}
            className={cn(
              'h-7 grow rounded-full px-3 text-[12px] whitespace-nowrap transition-colors',
              f === filter ? 'bg-lime font-bold text-ink' : 'bg-white font-semibold text-ink-2 ring-1 ring-inset ring-line hover:bg-divider',
            )}
          >
            {FILTER_LABEL[f]} ({count(f)})
          </button>
        ))}
      </div>
      {/* 5 rows (h-14 = 3.5rem each) + pb-3 visible; the rest scrolls inside the card */}
      <ul className="flex max-h-[18.25rem] flex-col overflow-y-auto overscroll-contain px-3 pb-3 [scrollbar-color:var(--color-line)_transparent] [scrollbar-width:thin]">
        {rows.length === 0 && filter !== 'ALL' && <li className="px-2 py-6 text-center text-[13px] font-medium text-muted">Tidak ada biller {FILTER_LABEL[filter]}.</li>}
        {rows.map((h) => (
          <li key={h.billerId}>
            <button type="button" onClick={() => onSelect(h.billerId)} aria-current={h.billerId === selected} className={cn('flex w-full items-center gap-3 h-14 shrink-0 rounded-2xl px-2 text-left hover:bg-canvas', h.billerId === selected && 'bg-canvas')}>
              <BillerAvatar category={h.category} size={32} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-bold">{h.displayName}</span>
                <span className="block truncate text-[11px] font-medium text-muted">
                  {h.latencyP95Ms === null
                    ? 'Endpoint tidak dipanggil'
                    : h.isRecovering
                      ? `Pulih (${formatNumber(h.consecutiveSuccesses)} sukses) · p95 ${formatNumber(h.latencyP95Ms)} ms`
                      : `p95 ${formatNumber(h.latencyP95Ms)} ms · error mitra ${formatPercent(h.errorRatePercent)}`}
                </span>
              </span>
              <HealthBadge value={h.health} />
            </button>
          </li>
        ))}
        {filter === 'ALL' && <li className="flex h-14 shrink-0 items-center gap-3 px-2">
          <span className="flex size-8 items-center justify-center rounded-[10px] bg-success-soft text-success">
            <CheckCircle2 className="size-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] font-bold">{normal} biller lainnya</span>
            <span className="block text-[11px] font-medium text-muted">Semua dalam ambang latensi</span>
          </span>
          <HealthBadge value="NORMAL" />
        </li>}
      </ul>
    </Card>
  )
}

export default function IncidentPage() {
  const role = useAuthStore((s) => s.admin?.role)
  const canOps = can(role, 'transactions:ops')
  const canStatus = can(role, 'billers:status')
  const [params, setParams] = useSearchParams()
  const health = useBillerHealth()
  const auto = health.data?.filter((h) => (ATTENTION as readonly string[]).includes(h.health)).sort((a, b) => RANK[a.health] - RANK[b.health])[0]
  const billerId = Number(params.get('billerId')) || auto?.billerId || null
  const incident = useIncident(billerId)
  const adminBiller = useBillerById(billerId)
  const processQueue = useProcessRetryQueue()
  const [target, setTarget] = useState<BillerStatus | null>(null)

  const d = incident.data
  const b = d?.biller
  const select = (id: number) => setParams({ billerId: String(id) })

  if (health.isError) return <ErrorState error={health.error} onRetry={() => health.refetch()} />
  if (health.data && !billerId) {
    return (
      <>
        <PageHeader title="Insiden Biller" subtitle="Latensi dan error rate endpoint mitra" />
        <Card>
          <EmptyState icon={<ShieldCheck />} title="Tidak ada insiden aktif" message="Latensi dan error rate semua biller normal." />
        </Card>
        <StatusList health={health.data} selected={null} onSelect={select} />
      </>
    )
  }

  return (
    <>
      <h1 className="sr-only">Insiden Biller</h1>
      {!d || !b ? (
        incident.isError ? (
          <ErrorState error={incident.error} onRetry={() => incident.refetch()} />
        ) : (
          <Skeleton className="h-36 rounded-card" />
        )
      ) : (
        <section
          className={cn(
            'flex flex-col gap-4 rounded-card p-5 ring-1 lg:flex-row lg:items-center',
            b.health === 'NORMAL'
              ? 'bg-success-soft/50 ring-success-soft'
              : b.health === 'WASPADA'
                ? 'bg-warning-soft/60 ring-warning/25'
                : 'bg-danger-soft/70 ring-brand-soft',
          )}
        >
          <span
            className={cn(
              'flex size-[52px] shrink-0 items-center justify-center rounded-2xl text-white',
              b.health === 'MAINTENANCE'
                ? 'bg-ink-2'
                : b.health === 'NORMAL'
                  ? 'bg-success'
                  : b.isRecovering
                    ? 'bg-warning'
                    : 'bg-brand',
            )}
          >
            {b.health === 'MAINTENANCE' ? (
              <Wrench className="size-6" />
            ) : b.health === 'NORMAL' ? (
              <ShieldCheck className="size-6" />
            ) : b.isRecovering ? (
              <CheckCircle2 className="size-6" />
            ) : (
              <WifiOff className="size-6" />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
              <HealthBadge value={b.health} />
              <RecoveryBadge biller={b} />
              {b.incidentSince && !b.isRecovering && (
                <>
                  <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-brand-ink">504 Gateway Timeout</span>
                  <span className="text-brand-ink">{sinceLabel(b.incidentSince)}</span>
                </>
              )}
              {b.incidentSince && b.isRecovering && (
                <span className="rounded-full bg-white/80 px-2.5 py-0.5 text-ink-2 ring-1 ring-line">
                  Insiden awal {sinceLabel(b.incidentSince)}
                </span>
              )}
              {b.health === 'MAINTENANCE' && <span className="text-ink-2">{b.reactivateAt ? `Aktif kembali otomatis ${formatTimeWIB(b.reactivateAt)} WIB` : 'Aktif kembali manual'}</span>}
            </div>
            <h2 className="mt-1 text-[22px] leading-tight font-extrabold">{headline(b)}</h2>
            <p className="mt-1 text-[13px] font-medium text-ink-2">
              {b.latencyP95Ms !== null && (
                <>
                  Latensi p95 <b>{latencyLabel(b.latencyP95Ms)}</b> (normal ≤ {d.thresholdMs} ms) dan error rate mitra <b>{formatPercent(b.errorRatePercent)}</b>.{' '}
                </>
              )}
              {b.isRecovering ? (
                <>
                  Partner terdeteksi pulih ({formatNumber(b.consecutiveSuccesses)} sukses beruntun{b.lastSuccessAt ? `, terakhir ${formatTimeWIB(b.lastSuccessAt)} WIB` : ''}).{' '}
                </>
              ) : (
                b.lastTransactionAt &&
                b.lastTransactionStatus && (
                  <>
                    Transaksi terakhir {LAST_TX_LABEL[b.lastTransactionStatus]} pukul {formatTimeWIB(b.lastTransactionAt)} WIB.{' '}
                  </>
                )
              )}
              {b.health === 'MAINTENANCE' && b.maintenanceReason && <>Alasan: {b.maintenanceReason}. </>}
              {d.impact.heldTransactions > 0 && b.isRecovering && b.status === 'ACTIVE'
                ? `${formatNumber(d.impact.heldTransactions)} transaksi tertahan di Retry Queue — aman diproses ulang sekarang.`
                : `${formatNumber(d.impact.heldTransactions)} transaksi tertahan di Retry Queue. Batch berikutnya menagih ±${formatNumber(d.impact.activeMandates)} mandat ${b.displayName}.`}
            </p>
          </div>
          <div className="flex shrink-0 flex-col gap-2 sm:flex-row lg:flex-col">
            {canOps && d.impact.heldTransactions > 0 && b.status === 'ACTIVE' && (
              <Button
                icon={<RotateCw className="size-4" />}
                title="Proses ulang seluruh Retry Queue sekarang"
                loading={processQueue.isPending}
                onClick={() => processQueue.mutate(undefined, { onSuccess: (r) => toastSuccess('Retry Queue diproses', `${r.succeededCount} sukses · ${r.requeuedCount} antre ulang · ${r.failedCount} gagal`) })}
              >
                Switch to Retry
              </Button>
            )}
            {canStatus && adminBiller.data && (b.status === 'ACTIVE' ? (
              <Button variant="secondary" className="text-brand-ink ring-brand" icon={<Pause className="size-4" />} onClick={() => setTarget('MAINTENANCE')}>
                Hold Batch {b.displayName}
              </Button>
            ) : (
              <Button variant="secondary" icon={<Power className="size-4" />} onClick={() => setTarget('ACTIVE')}>
                Aktifkan sekarang
              </Button>
            ))}
          </div>
        </section>
      )}

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-4">
          {d ? <LatencyCard data={d} /> : <Skeleton className="h-72 rounded-card" />}
          <Card>
            <CardHeader title="Log kejadian" subtitle="Hari ini, waktu WIB" />
            {!d ? (
              <div className="p-5 pt-0">
                <Skeleton className="h-28" />
              </div>
            ) : d.events.length === 0 ? (
              <EmptyState title="Belum ada kejadian" message="Timeout, retry, dan perubahan status tercatat di sini." />
            ) : (
              <ol className="flex flex-col gap-3 px-5 pb-5">
                {d.events.map((e) => (
                  <li key={`${e.at}-${e.title}`} className="grid grid-cols-[44px_14px_1fr] items-start gap-2">
                    <time className="pt-0.5 font-mono text-[11px] text-muted">{formatTimeWIB(e.at)}</time>
                    <span className={cn('mt-1.5 size-2.5 rounded-full', { danger: 'bg-danger', warning: 'bg-brand', info: 'bg-blue', success: 'bg-teal' }[e.tone])} />
                    <span>
                      <span className="block text-[13px] font-bold">{e.title}</span>
                      <span className="block text-[11.5px] font-medium text-muted">{e.detail}</span>
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>

        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader
              title="Dampak antrean"
              action={
                canOps &&
                billerId && (
                  <Link to={`/admin/retry-queue?billerId=${billerId}`} className="flex items-center gap-1 text-[13px] font-bold text-brand-ink">
                    Retry Queue <ArrowRight className="size-4" />
                  </Link>
                )
              }
            />
            {!d ? (
              <div className="p-5 pt-0">
                <Skeleton className="h-40" />
              </div>
            ) : (
              <dl className="grid grid-cols-2 gap-3 px-5 pb-5">
                {(
                  [
                    ['Transaksi tertahan', formatNumber(d.impact.heldTransactions), 'status RETRY_QUEUE', true],
                    ['Nilai tertahan', formatIDRCompact(d.impact.heldAmount), formatIDR(d.impact.heldAmount, 0), false],
                    ['FBI tertahan', formatIDRCompact(d.impact.heldFee), 'bni_fee transaksi tertahan', false],
                    ['Risiko batch berikutnya', `±${formatNumber(d.impact.activeMandates)}`, `mandat ${b?.displayName ?? ''} terjadwal`, true],
                  ] as const
                ).map(([k, v, foot, warn]) => (
                  <div key={k} className="min-w-0 rounded-2xl bg-canvas p-3">
                    <dt className="text-[11px] font-semibold text-muted">{k}</dt>
                    <dd className={cn('truncate text-xl font-extrabold', warn && d.impact.heldTransactions > 0 && 'text-brand-ink')}>{v}</dd>
                    <dd className="truncate text-[11px] font-medium text-muted">{foot}</dd>
                  </div>
                ))}
              </dl>
            )}
          </Card>
          {health.data ? <StatusList health={health.data} selected={billerId} onSelect={select} /> : <Skeleton className="h-48 rounded-card" />}
          {b && b.latencyP95Ms !== null && (
            <p className="px-1 text-[11px] font-medium text-muted">
              Latensi saat ini <LatencyText ms={b.latencyP95Ms} threshold={d?.thresholdMs} /> (disimulasikan backend).
            </p>
          )}
        </div>
      </div>

      {target && adminBiller.data && <BillerStatusModal biller={adminBiller.data} target={target} onClose={() => setTarget(null)} />}
    </>
  )
}
