import { Activity, Ban, CheckCircle2, Circle, CircleCheck, CircleSlash, Loader2, Pencil, Plus, Power, Trash2, TriangleAlert, Wrench } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { PageHeader } from '../../components/templates/AppShell'
import { Badge, StatusBadge } from '../../components/atoms/Badge'
import { Button } from '../../components/atoms/Button'
import { Card, CardHeader } from '../../components/molecules/Card'
import { cn } from '../../components/atoms/cn'
import { DataTable, type Column } from '../../components/organisms/DataTable'
import { Skeleton } from '../../components/molecules/Feedback'
import { SearchInput, Select } from '../../components/molecules/Form'
import { RowMenu, type MenuItem } from '../../components/molecules/Menu'
import { Modal } from '../../components/organisms/Overlay'
import { HealthBadge, LatencyText, SettlementPill } from '../../dashboard/components/HealthBits'
import { LIVE_MS, useBillerHealth } from '../../dashboard/dashboard.queries'
import type { BillerHealth } from '../../dashboard/dashboard.types'
import { recoverySummary } from '../../dashboard/health'
import { BILLER_CATEGORIES, BILLER_STATUSES, can, CATEGORY_LABEL } from '../../lib/constants'
import { formatDateTimeWIB } from '../../lib/date'
import { formatNumber, formatPercent } from '../../lib/money'
import { defaultPageSize } from '../../lib/pagination'
import { useDraft } from '../../lib/useDraft'
import { useSchedulerStatus } from '../../scheduler/scheduler.queries'
import { buildBatchTimeline, type StepState } from '../../scheduler/timeline'
import { useAuthStore } from '../../stores/useAuthStore'
import { toastSuccess } from '../../stores/useUiStore'
import type { AdminBiller, BillerCategory, BillerStatus } from '../../types/database.types'
import { useBillers, useDeleteBiller } from '../billers.queries'
import { BillerAvatar } from '../components/BillerAvatar'
import { BillerStatusModal } from '../components/BillerStatusModal'

const STATUS_LABEL: Record<BillerStatus, string> = { ACTIVE: 'Aktif', MAINTENANCE: 'Maintenance', INACTIVE: 'Nonaktif' }

type Row = AdminBiller & { health?: BillerHealth }

/** Right column card 1: today's cron runs (Figma "Pengiriman batch harian"). */
const STEP_UI: Record<StepState, { label: string; text: string; icon: ReactNode }> = {
  done: { label: 'Selesai', text: 'text-success', icon: <CheckCircle2 className="size-[18px] fill-success text-white" /> },
  running: { label: 'Berjalan', text: 'text-ink-2', icon: <Loader2 className="size-[18px] animate-spin text-ink-2" /> },
  pending: { label: 'Menunggu', text: 'text-muted', icon: <Circle className="size-[18px] text-muted" /> },
  late: { label: 'Terlambat', text: 'text-warning', icon: <TriangleAlert className="size-[18px] text-warning" /> },
  off: { label: 'Cron mati', text: 'text-muted', icon: <CircleSlash className="size-[18px] text-muted" /> },
  live: { label: 'Memantau', text: 'text-success', icon: <Activity className="size-[18px] text-success" /> },
}

function BatchTimelineCard() {
  const role = useAuthStore((s) => s.admin?.role)
  const status = useSchedulerStatus(can(role, 'scheduler:view'))
  const maintenance = useBillers({ page: 1, limit: 50, status: 'MAINTENANCE' }) // same key as MaintenanceList: no extra request
  // "Now" = last sync time: pure during render, re-renders on every poll, so "Terlambat" lags the clock by ≤ 30 s.
  const now = new Date(status.dataUpdatedAt)
  const t = status.data && buildBatchTimeline(status.data, maintenance.data?.items ?? [], now)
  const header = !status.data ? null : t?.running ? (
    <Badge tone="info" dot>Sedang berjalan</Badge>
  ) : (
    <Badge tone={status.data.cronEnabled ? 'success' : 'neutral'} dot>{status.data.cronEnabled ? 'Cron aktif' : 'Cron mati'}</Badge>
  )
  return (
    <Card>
      <CardHeader title="Pengiriman batch harian" action={header} />
      <div className="px-5 pb-5">
        {status.isPending && status.fetchStatus !== 'idle' && (
          <div className="flex flex-col gap-3" aria-busy>
            <Skeleton className="h-2 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        )}
        {status.isError && (
          <p role="alert" className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-danger">
            Status scheduler gagal dimuat.
            <button type="button" className="font-bold text-brand-ink underline" onClick={() => status.refetch()}>
              Coba Lagi
            </button>
          </p>
        )}
        {t && (
          <>
            <div className="mb-4">
              <div className="flex items-center justify-between gap-2 text-[11.5px] font-semibold text-muted">
                <span>Progres hari ini</span>
                <span className="text-ink-2">
                  {t.done}/{t.total} tahap
                </span>
              </div>
              <div
                role="progressbar"
                aria-label="Progres batch harian"
                aria-valuemin={0}
                aria-valuemax={t.total}
                aria-valuenow={t.done}
                className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-track"
              >
                <div className="h-full rounded-full bg-success transition-[width] duration-500" style={{ width: `${(t.done / t.total) * 100}%` }} />
              </div>
            </div>
            <ol className="flex flex-col gap-3.5">
              {t.steps.map((s, i) => {
                const ui = STEP_UI[s.state]
                return (
                  <li key={s.key} className="relative flex gap-3">
                    {i < t.steps.length - 1 && <span aria-hidden className="absolute top-6 -bottom-3 left-[8.5px] w-px bg-track" />}
                    <span className="mt-px shrink-0">{ui.icon}</span>
                    <span className="min-w-0 flex-1">
                      {/* Label pinned top-right (never wraps); the title wraps instead, so every row lines up the same */}
                      <span className="flex items-start justify-between gap-2">
                        <span className="min-w-0 text-[13px] leading-snug font-bold break-words">{s.title}</span>
                        <span className={cn('mt-0.5 shrink-0 text-[11px] font-bold whitespace-nowrap', ui.text)}>{ui.label}</span>
                      </span>
                      <span className="block text-[11.5px] font-medium break-words text-muted">{s.detail}</span>
                    </span>
                  </li>
                )
              })}
            </ol>
          </>
        )}
      </div>
    </Card>
  )
}

function DeleteBillerModal({ biller, onClose }: { biller: AdminBiller; onClose: () => void }) {
  const del = useDeleteBiller()
  return (
    <Modal
      open
      onClose={onClose}
      icon={<Trash2 />}
      title={`Hapus ${biller.displayName}?`}
      subtitle={<code className="font-mono">{biller.billerCode}</code>}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Batal
          </Button>
          <Button
            variant="danger"
            icon={<Trash2 className="size-4" />}
            loading={del.isPending}
            onClick={() =>
              del.mutate(biller.billerId, {
                onSuccess: () => {
                  toastSuccess(`${biller.displayName} dihapus`)
                  onClose()
                },
              })
            }
          >
            Hapus biller
          </Button>
        </>
      }
    >
      <p className="text-[13px] font-medium text-ink-2">
        Biller disembunyikan dari katalog nasabah (soft delete, status <b>Nonaktif</b>). Data, mandat, dan riwayat transaksi tetap
        tersimpan; biller bisa diaktifkan kembali kapan saja.
      </p>
    </Modal>
  )
}

/** Right column card 2: billers in maintenance and when they come back. */
function MaintenanceList() {
  const query = useBillers({ page: 1, limit: 50, status: 'MAINTENANCE' })
  return (
    <Card>
      <CardHeader title="Biller dalam maintenance" subtitle="Aktif kembali manual atau terjadwal" />
      <ul className="flex flex-col gap-3 px-5 pb-5">
        {query.isPending && <Skeleton className="h-10 w-full" />}
        {query.data?.items.length === 0 && <li className="text-xs font-medium text-muted">Tidak ada. Semua biller berjalan.</li>}
        {query.data?.items.map((b) => (
          <li key={b.billerId} className="flex items-center gap-2.5">
            <BillerAvatar category={b.category} logoUrl={b.logoUrl} size={32} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-bold">{b.displayName}</span>
              <span className="block truncate text-[11px] font-medium text-muted">{b.maintenanceReason ?? 'Tanpa alasan'}</span>
            </span>
            <span className="shrink-0 text-right text-[11px] font-bold">
              {b.reactivateAt ? (
                <>
                  <span className="block text-success">Terjadwal</span>
                  <span className="block font-medium text-muted">{formatDateTimeWIB(b.reactivateAt).replace(' WIB', '')}</span>
                </>
              ) : (
                <span className="text-muted">Manual</span>
              )}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  )
}

export default function BillersPage() {
  const role = useAuthStore((s) => s.admin?.role)
  const canWrite = can(role, 'billers:write')
  const canStatus = can(role, 'billers:status')
  const navigate = useNavigate()
  const [page, setPage] = useDraft('billers:page', 1)
  const [limit, setLimit] = useDraft('billers:limit', defaultPageSize)
  const [search, setSearch] = useDraft('billers:search', '')
  const [category, setCategory] = useDraft<BillerCategory | ''>('billers:category', '')
  const [status, setStatus] = useDraft<BillerStatus | ''>('billers:status', '')
  const [statusTarget, setStatusTarget] = useState<{ biller: AdminBiller; target: BillerStatus } | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<AdminBiller | null>(null)
  const query = useBillers({ page, limit, search: search || undefined, category: category || undefined, status: status || undefined })
  const health = useBillerHealth()

  const healthById = new Map(health.data?.map((h) => [h.billerId, h]))
  const rows: Row[] | undefined = query.data?.items.map((b) => ({ ...b, health: healthById.get(b.billerId) }))
  const totalMandates = health.data?.reduce((n, h) => n + h.activeMandates, 0) ?? 0
  const scoped = health.data?.filter((h) => (!category || h.category === category) && (!status || h.status === status)) ?? []
  const settledNormal = scoped.filter((h) => h.settlement === 'NORMAL').length

  const menu = (b: AdminBiller): MenuItem[] => [
    ...(canWrite ? [{ label: 'Ubah data biller', icon: <Pencil />, onSelect: () => navigate(`/admin/billers/${b.billerId}/edit`) }] : []),
    ...(canStatus && b.status === 'ACTIVE' ? [{ label: 'Ubah ke Maintenance', icon: <Wrench />, onSelect: () => setStatusTarget({ biller: b, target: 'MAINTENANCE' }) }] : []),
    ...(canStatus && b.status !== 'ACTIVE' ? [{ label: 'Aktifkan sekarang', icon: <Power />, onSelect: () => setStatusTarget({ biller: b, target: 'ACTIVE' }) }] : []),
    ...(canStatus && b.status !== 'INACTIVE' ? [{ label: 'Nonaktifkan', icon: <Ban />, onSelect: () => setStatusTarget({ biller: b, target: 'INACTIVE' }) }] : []),
    ...(canWrite && b.status !== 'INACTIVE' ? [{ label: 'Hapus biller', icon: <Trash2 />, danger: true, onSelect: () => setDeleteTarget(b) }] : []),
  ]

  const num = (v: number | undefined) => (v === undefined ? <span className="text-subtle">…</span> : formatNumber(v))
  const columns: Column<Row>[] = [
    {
      key: 'biller',
      header: 'Biller',
      sortValue: (b) => b.displayName,
      mobileHidden: true,
      cell: (b) => (
        <div className="flex items-center gap-2.5">
          <BillerAvatar category={b.category} logoUrl={b.logoUrl} size={32} />
          <div className="min-w-0">
            <p className="max-w-48 truncate font-extrabold">{b.displayName}</p>
            <p className="text-[11px] font-medium text-muted">
              {CATEGORY_LABEL[b.category]} · {b.billingNature === 'FIXED' ? 'Fixed' : 'Dynamic'}
            </p>
          </div>
        </div>
      ),
    },
    { key: 'mandates', header: 'Mandat', align: 'right', sortValue: (b) => b.health?.activeMandates ?? 0, cell: (b) => num(b.health?.activeMandates) },
    { key: 'today', header: 'Hari ini', align: 'right', sortValue: (b) => b.health?.todayTotal ?? 0, cell: (b) => num(b.health?.todayTotal) },
    {
      key: 'latency',
      header: 'Latensi p95',
      align: 'right',
      sortValue: (b) => b.health?.latencyP95Ms ?? -1,
      cell: (b) => (b.health ? <LatencyText ms={b.health.latencyP95Ms} /> : <span className="text-subtle">…</span>),
    },
    { key: 'settlement', header: 'Settlement', align: 'center', cell: (b) => (b.health ? <SettlementPill value={b.health.settlement} /> : null) },
    {
      key: 'success',
      header: 'Success',
      align: 'right',
      sortValue: (b) => Number(b.health?.successRatePercent ?? -1),
      cell: (b) => {
        const rate = b.health?.successRatePercent
        if (!rate || b.status !== 'ACTIVE') return <span className="text-subtle">—</span>
        return <span className={cn('tabular-nums', Number(rate) < 98 && 'text-brand-ink')}>{formatPercent(rate)}</span>
      },
    },
    {
      key: 'status',
      header: 'Status',
      align: 'center',
      sortValue: (b) => b.status,
      cell: (b) => {
        if (!b.health || b.status !== 'ACTIVE') return <StatusBadge status={b.status} />
        const badge = b.health.health !== 'NORMAL' ? <HealthBadge value={b.health.health} /> : <StatusBadge status={b.status} />
        if (!b.health.isRecovering) return badge
        return (
          <div className="inline-flex flex-col items-center gap-0.5" title={recoverySummary(b.health) ?? undefined}>
            {badge}
            <span className="text-[10.5px] font-semibold whitespace-nowrap text-success">
              Pulih · {formatNumber(b.health.consecutiveSuccesses)} sukses
            </span>
          </div>
        )
      },
    },
    { key: 'aksi', header: 'Aksi', align: 'center', mobileHidden: true, cell: (b) => <RowMenu label={`Aksi untuk ${b.displayName}`} items={menu(b)} /> },
  ]

  return (
    <>
      <PageHeader
        title="Biller Aktif & Jadwal Recurring"
        subtitle={
          query.data
            ? `${formatNumber(query.data.meta.total)} biller · ${formatNumber(totalMandates)} mandat aktif · settlement T+0`
            : 'Katalog mitra Direct API'
        }
        actions={
          <>
            <SearchInput
              placeholder="Cari biller atau kode"
              defaultValue={search}
              label="Cari biller"
              onSearch={(q) => {
                setSearch(q)
                setPage(1)
              }}
            />
            <Select
              aria-label="Filter kategori"
              className="w-[calc(50%-4px)] sm:w-44"
              value={category}
              onChange={(v) => {
                setCategory(v)
                setPage(1)
              }}
              placeholder="Semua kategori"
              options={BILLER_CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABEL[c] }))}
            />
            <Select
              aria-label="Filter status"
              className="w-[calc(50%-4px)] sm:w-40"
              value={status}
              onChange={(v) => {
                setStatus(v)
                setPage(1)
              }}
              placeholder="Semua status"
              options={BILLER_STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s] }))}
            />
            {canWrite && (
              <Link to="/admin/billers/new" className="w-full md:w-auto">
                <Button className="w-full" icon={<Plus className="size-4" />}>Tambah Biller</Button>
              </Link>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 items-start gap-5 2xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex min-w-0 flex-col gap-2">
          <DataTable
            columns={columns}
            rows={rows}
            rowKey={(b) => b.billerId}
            isLoading={query.isPending}
            error={query.error}
            onRetry={() => query.refetch()}
            meta={query.data?.meta}
            onPageChange={setPage}
            onLimitChange={(n) => {
              setLimit(n)
              setPage(1)
            }}
            pageNoun="biller"
            rowClassName={(b) => (b.health?.settlement === 'TERTUNDA' ? (b.health.isRecovering ? 'bg-warning-soft/30' : 'bg-brand-soft/30') : undefined)}
            mobileTitle={(b) => (
              <span className="flex items-center gap-2">
                <BillerAvatar category={b.category} logoUrl={b.logoUrl} /> {b.displayName}
              </span>
            )}
            mobileActions={(b) => <RowMenu label={`Aksi untuk ${b.displayName}`} items={menu(b)} />}
            empty={{
              title: 'Belum ada biller',
              message: 'Tidak ada biller yang cocok dengan filter. Ubah filter atau tambahkan mitra baru.',
              action: canWrite ? (
                <Link to="/admin/billers/new">
                  <Button size="sm" icon={<Plus className="size-3.5" />}>
                    Tambah Biller
                  </Button>
                </Link>
              ) : undefined,
            }}
          />
          {health.data && scoped.length > 0 && (
            <p className={cn('flex items-start gap-1.5 px-1 text-xs font-semibold md:justify-end', settledNormal === scoped.length ? 'text-success' : 'text-ink-2')}>
              <CircleCheck className="mt-px size-4 shrink-0" />
              <span>
                {formatNumber(settledNormal)} dari {formatNumber(scoped.length)} biller{category || status ? ' (sesuai filter)' : ''} settlement normal
                <span className="text-muted"> · latensi diperbarui tiap {LIVE_MS.health / 1000} detik</span>
              </span>
            </p>
          )}
        </div>
        <div className="grid min-w-0 grid-cols-1 items-start gap-5 md:grid-cols-2 2xl:grid-cols-1">
          <BatchTimelineCard />
          <MaintenanceList />
        </div>
      </div>

      {deleteTarget && <DeleteBillerModal biller={deleteTarget} onClose={() => setDeleteTarget(null)} />}
      {statusTarget && <BillerStatusModal biller={statusTarget.biller} target={statusTarget.target} onClose={() => setStatusTarget(null)} />}
    </>
  )
}
