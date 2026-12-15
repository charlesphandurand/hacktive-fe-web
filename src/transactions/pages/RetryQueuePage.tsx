import { AlertTriangle, ArrowRight, CheckCircle2, Search, RotateCw } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { PageHeader } from '../../components/templates/AppShell'
import { Button } from '../../components/atoms/Button'
import { DataTable, type Column } from '../../components/organisms/DataTable'
import { useBillerHealth } from '../../dashboard/dashboard.queries'
import { can } from '../../lib/constants'
import { useAuthStore } from '../../stores/useAuthStore'
import { toastSuccess } from '../../stores/useUiStore'
import { SearchInput, Segmented, Select } from '../../components/molecules/Form'
import { Drawer } from '../../components/organisms/Overlay'
import { cn } from '../../components/atoms/cn'
import { formatDateTimeWIB, formatSinceWIB, formatTimeWIB, WIB_TZ } from '../../lib/date'
import { formatIDR, formatNumber } from '../../lib/money'
import { defaultPageSize } from '../../lib/pagination'
import { useDraft } from '../../lib/useDraft'
import { BillerAvatar } from '../../billers/components/BillerAvatar'
import type { FailureGroup, RetryQueueItem } from '../../types/feature.types'
import { useProcessRetryQueue, useRetryOne, useRetryQueue, useRetryQueueSummary } from '../transactions.queries'

type Tab = 'ALL' | FailureGroup

const GROUP: Record<FailureGroup, { label: string; dot: string; hint: (t: RetryQueueItem) => string }> = {
  TIMEOUT: { label: 'Timeout biller', dot: 'bg-brand', hint: (t) => `HTTP ${t.responseCode} · ${t.billerName ?? 'biller'}` },
  BALANCE: { label: 'Saldo tidak cukup', dot: 'bg-brand', hint: (t) => (t.remainingRetries > 0 ? 'Saldo bisa berubah · bisa retry' : 'Batas retry habis') },
  REFERENCE: { label: 'Referensi tidak valid', dot: 'bg-subtle', hint: (t) => `HTTP ${t.responseCode} · hubungi nasabah` },
  OTHER: { label: 'Lainnya', dot: 'bg-subtle', hint: (t) => t.failureReason ?? `HTTP ${t.responseCode ?? '—'}` },
}

/** Retrying a bad customer reference cannot succeed, so it is excluded with exhausted quotas. */
function canRetry(t: RetryQueueItem) {
  return t.status === 'RETRY_QUEUE' && t.remainingRetries > 0 && t.failureGroup !== 'REFERENCE'
}

/** "Andi Pratama" -> "Andi P***" (only what ops needs to recognise the customer). */
function maskName(name: string | null) {
  if (!name) return '—'
  const [first, second] = name.split(/\s+/)
  return second ? `${first} ${second[0]}***` : first
}

const ymd = new Intl.DateTimeFormat('en-CA', { timeZone: WIB_TZ })
/** Figma-style reference: TX-20261202-018832 */
function txCode(t: RetryQueueItem) {
  return `TX-${ymd.format(new Date(t.executedAt)).replaceAll('-', '')}-${String(t.transactionId).padStart(6, '0')}`
}

const CAUSE: Record<FailureGroup, string> = {
  TIMEOUT: 'Biller tidak merespons',
  BALANCE: 'Saldo nasabah tidak cukup',
  REFERENCE: 'Nomor pelanggan ditolak biller',
  OTHER: 'Kegagalan lain',
}

/** "5c2e…91ab": enough to match against logs; full key on hover. */
const shortKey = (k: string) => (k.length > 12 ? `${k.slice(0, 4)}…${k.slice(-4)}` : k)

/** Figma w05 inspect drawer (133:2408), filled only with fields TRANSACTION_LOGS actually stores. */
function InspectDrawer({ tx, onClose }: { tx: RetryQueueItem | null; onClose: () => void }) {
  const [action, setAction] = useState<'retry' | 'auto'>(() => (tx && canRetry(tx) ? 'retry' : 'auto'))
  const [ack, setAck] = useState(false)
  const [openedAt] = useState(() => new Date().toISOString())
  const admin = useAuthStore((s) => s.admin)
  const retry = useRetryOne()
  if (!tx) return null
  const retryable = canRetry(tx)
  const group = GROUP[tx.failureGroup]

  const confirm = () => {
    if (action === 'auto') return onClose()
    retry.mutate(tx.transactionId, {
      onSuccess: (r) => {
        toastSuccess(r.status === 'SUCCESS' ? 'Retry berhasil' : 'Retry dieksekusi', `${txCode(tx)} → ${r.status}`)
        onClose()
      },
    })
  }

  const log: { at: string; dot: string; title: string; note: string }[] = [
    { at: tx.executedAt, dot: 'bg-[#3e63dd]', title: 'Mandat dipilih batch', note: `mandat #${tx.mandateId}` },
    { at: tx.executedAt, dot: 'bg-danger', title: tx.status === 'FAILED' ? 'Debet gagal' : 'Masuk Retry Queue', note: `${tx.responseCode ? `HTTP ${tx.responseCode} · ` : ''}${group.label}` },
    ...(tx.retryCount > 0 ? [{ at: '', dot: 'bg-brand', title: `Retry ${tx.retryCount}x dijalankan`, note: `sisa ${tx.remainingRetries} dari ${tx.maxRetries}` }] : []),
    { at: openedAt, dot: 'bg-teal', title: `${admin?.fullName ?? 'Admin'} membuka kasus`, note: admin?.role ?? 'ADMIN' },
  ]

  return (
    <Drawer
      open
      onClose={onClose}
      icon={<BillerAvatar category={tx.category ?? 'STREAMING'} />}
      title="Detail Pengecualian"
      subtitle={
        <span className="font-mono">
          {txCode(tx)} · {tx.billerName ?? tx.billerCode}
        </span>
      }
      footer={
        <>
          <label className="mr-auto flex min-w-0 flex-1 basis-56 items-start gap-2 text-[11.5px] leading-[15px] font-semibold text-ink-2">
            <input type="checkbox" name="ack" checked={ack} onChange={(e) => setAck(e.target.checked)} className="mt-px size-[18px] shrink-0 accent-ink" />
            <span>
              Saya memahami tindakan ini dicatat di audit log atas nama <b>{admin?.username ?? 'admin'}</b>
            </span>
          </label>
          <Button variant="secondary" onClick={onClose}>
            Batal
          </Button>
          <Button icon={<RotateCw className="size-4" />} loading={retry.isPending} disabled={!ack} onClick={confirm}>
            {action === 'retry' ? 'Konfirmasi & Retry' : 'Konfirmasi'}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-[13px]">
        <div className="flex flex-wrap gap-2">
          <span className="inline-flex h-6 items-center gap-1.5 rounded-full bg-danger-soft px-2.5 text-xs font-bold text-danger">
            <span className="size-[7px] rounded-full bg-danger" /> {tx.status} · {group.label}
          </span>
          {(tx.responseCode || tx.remainingRetries === 0) && (
            <span className="inline-flex h-6 items-center gap-1.5 rounded-full bg-brand-soft px-2.5 text-xs font-bold text-brand-ink">
              <AlertTriangle className="size-3.5" /> {tx.remainingRetries === 0 ? 'Batas retry habis' : `HTTP ${tx.responseCode}`}
            </span>
          )}
        </div>

        <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 sm:grid-cols-3">
          {(
            [
              ['Nasabah', tx.customerName ?? '—', false],
              ['No. pelanggan', tx.customerRefNumber ?? '—', false],
              ['Nominal', formatIDR(tx.amount, 0), false],
              ['Rekening', tx.accountNumber ?? '—', false],
              ['Mandat', `#${tx.mandateId}`, false],
              ['Idempotency key', shortKey(tx.idempotencyKey), true],
            ] as const
          ).map(([k, v, mono]) => (
            <div key={k} className="min-w-0">
              <dt className="text-xs font-semibold text-muted">{k}</dt>
              <dd className={cn('truncate font-bold', mono ? 'font-mono text-[11.6px] leading-[19.5px]' : 'text-[13px]')} title={mono ? tx.idempotencyKey : undefined}>
                {v}
              </dd>
            </div>
          ))}
        </dl>

        <section className="flex flex-col gap-1.5 rounded-2xl bg-[#fef1ea] p-3.5 ring-1 ring-brand-soft ring-inset">
          <p className="flex items-center gap-2 text-[13px] font-extrabold text-brand-ink">
            <AlertTriangle className="size-4" /> {CAUSE[tx.failureGroup]}
          </p>
          <div className="grid grid-cols-3 gap-3 pt-0.5">
            {(
              [
                ['Tagihan', formatIDR(tx.amount, 0), 'text-ink'],
                ['Fee', formatIDR(tx.feeAmount, 0), 'text-ink'],
                ['Total didebet', formatIDR(tx.totalDebited, 0), 'text-danger'],
              ] as const
            ).map(([k, v, tone]) => (
              <div key={k} className="min-w-0">
                <p className="text-xs font-semibold text-muted">{k}</p>
                <p className={cn('truncate text-base font-extrabold', tone)} title={v}>
                  {v}
                </p>
              </div>
            ))}
          </div>
          <p className="text-[11.5px] leading-4 font-semibold text-ink-2">{tx.failureReason ?? group.hint(tx)}</p>
        </section>

        <section>
          <p className="text-[13px] font-extrabold">Riwayat log sistem</p>
          <ol className="mt-2 flex flex-col gap-1.5">
            {log.map((l, i) => (
              <li key={i} className="flex items-start gap-3">
                <span className="w-[42px] shrink-0 pt-px font-mono text-[10.8px] leading-[16.5px] text-muted">{l.at ? formatTimeWIB(l.at) : '—'}</span>
                <span className={cn('mt-1 size-2.5 shrink-0 rounded-full', l.dot)} />
                <span className="min-w-0 text-[12.5px] leading-4 font-bold">
                  {l.title} <span className="text-[11.5px] font-medium text-muted">· {l.note}</span>
                </span>
              </li>
            ))}
          </ol>
        </section>

        <div role="radiogroup" aria-label="Tindakan admin" className="flex flex-col gap-2">
          <p className="text-[13px] font-extrabold">Tindakan admin</p>
          {(
            [
              ['retry', 'Retry Now', 'Idempotency key dipertahankan · tidak ada debet ganda'],
              ['auto', 'Biarkan retry otomatis', 'Diproses pada Trigger Retry Queue berikutnya'],
            ] as const
          )
            // Options that cannot run are hidden, not disabled.
            .filter(([v]) => v === 'auto' || retryable)
            .map(([v, title, desc]) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={action === v}
              onClick={() => setAction(v)}
              className={cn('flex min-h-[50px] items-center gap-3 rounded-2xl px-3.5 py-2 text-left ring-inset', action === v ? 'bg-teal-soft ring-2 ring-ink' : 'ring-[1.5px] ring-line')}
            >
              <span className={cn('size-[18px] shrink-0 rounded-full bg-white', action === v ? 'border-[5px] border-ink' : 'ring-[1.5px] ring-subtle ring-inset')} />
              <span className="min-w-0">
                <span className="block text-[13px] leading-[17px] font-bold">{title}</span>
                <span className="block text-[11.5px] leading-[15px] font-medium text-muted">{desc}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
    </Drawer>
  )
}

export default function RetryQueuePage() {
  const [params, setParams] = useSearchParams()
  const billerId = Number(params.get('billerId')) || undefined
  const [tab, setTab] = useDraft<Tab>('retry:tab', 'ALL')
  const [search, setSearch] = useDraft('retry:search', '')
  const [page, setPage] = useDraft('retry:page', 1)
  const [limit, setLimit] = useDraft('retry:limit', defaultPageSize)
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [inspect, setInspect] = useState<RetryQueueItem | null>(null)
  const [bulkRunning, setBulkRunning] = useState(false)
  const role = useAuthStore((s) => s.admin?.role)
  const query = useRetryQueue({ page, limit, status: 'RETRY_QUEUE', reason: tab === 'ALL' ? undefined : tab, billerId, search: search || undefined })
  const summary = useRetryQueueSummary()
  const health = useBillerHealth(can(role, 'dashboard:view'))
  const retry = useRetryOne()
  const processQueue = useProcessRetryQueue()
  const s = summary.data

  const resetPaging = () => {
    setPage(1)
    setSelected(new Set())
  }
  const toggle = (id: number) =>
    setSelected((cur) => {
      const n = new Set(cur)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })

  const bulkRetry = async () => {
    setBulkRunning(true)
    let ok = 0
    // Sequential on purpose: each retry hits the biller Direct API; avoid bursting it
    for (const id of selected) {
      try {
        const r = await retry.mutateAsync(id)
        if (r.status === 'SUCCESS') ok++
      } catch {
        /* error toast already shown by MutationCache */
      }
    }
    setBulkRunning(false)
    setSelected(new Set())
    toastSuccess('Retry massal selesai', `${ok} dari ${selected.size} transaksi sukses`)
  }

  function rowActions(t: RetryQueueItem) {
    return (
      <div className="flex justify-end gap-1.5">
        {canRetry(t) && (
          <Button size="sm" loading={retry.isPending && retry.variables === t.transactionId} icon={<RotateCw className="size-3.5" />} onClick={() => retry.mutate(t.transactionId, { onSuccess: (r) => toastSuccess('Retry dieksekusi', `TX #${r.transactionId} → ${r.status}`) })}>
            Retry Now
          </Button>
        )}
        <Button size="sm" variant="secondary" aria-label={`Inspect ${txCode(t)}`} title="Inspect" icon={<Search className="size-3.5" />} onClick={() => setInspect(t)} />
      </div>
    )
  }

  // Select-all covers only rows that can actually be retried on this page.
  const selectable = (query.data?.items ?? []).filter(canRetry)
  const allSelected = selectable.length > 0 && selectable.every((t) => selected.has(t.transactionId))
  const someSelected = selectable.some((t) => selected.has(t.transactionId))

  const columns: Column<RetryQueueItem>[] = [
    {
      key: 'sel',
      header: selectable.length > 0 && (
        <input
          type="checkbox"
          name="retry-all"
          aria-label="Pilih semua transaksi yang bisa di-retry di halaman ini"
          checked={allSelected}
          ref={(el) => {
            if (el) el.indeterminate = someSelected && !allSelected
          }}
          onChange={() => setSelected(allSelected ? new Set() : new Set(selectable.map((t) => t.transactionId)))}
          className="size-4 align-middle accent-ink"
        />
      ),
      mobileHidden: true,
      cell: (t) => canRetry(t) && <input type="checkbox" name="retry" aria-label={`Pilih ${txCode(t)}`} checked={selected.has(t.transactionId)} onChange={() => toggle(t.transactionId)} className="size-4 accent-ink" />,
    },
    { key: 'id', header: 'ID transaksi', mobileHidden: true, cell: (t) => <span className="font-mono text-xs font-bold whitespace-nowrap">{txCode(t)}</span> },
    { key: 'time', header: 'Jam', sortValue: (t) => t.executedAt, cell: (t) => <span title={formatDateTimeWIB(t.executedAt)}>{formatTimeWIB(t.executedAt)}</span> },
    { key: 'customer', header: 'Nasabah', cell: (t) => <span className="whitespace-nowrap">{maskName(t.customerName)}</span> },
    {
      key: 'biller',
      header: 'Biller',
      cell: (t) => (
        <span className="flex items-center gap-2 md:whitespace-nowrap">
          {t.category && <BillerAvatar category={t.category} size={24} />}
          {t.billerName ?? t.billerCode ?? '—'}
        </span>
      ),
    },
    { key: 'amount', header: 'Nominal', align: 'right', sortValue: (t) => Number(t.totalDebited), cell: (t) => <b className="whitespace-nowrap">{formatIDR(t.totalDebited, 0)}</b> },
    {
      key: 'reason',
      header: 'Alasan kegagalan',
      cell: (t) => (
        <span className="block md:min-w-40">
          <span className="flex items-center gap-1.5 font-bold">
            <span className={cn('size-1.5 shrink-0 rounded-full', GROUP[t.failureGroup].dot)} /> {GROUP[t.failureGroup].label}
          </span>
          <span className={cn('block text-[11px] font-medium', t.remainingRetries === 0 ? 'text-brand-ink' : 'text-muted')}>{GROUP[t.failureGroup].hint(t)}</span>
        </span>
      ),
    },
    {
      key: 'retry',
      header: 'Retry',
      align: 'center',
      sortValue: (t) => t.retryCount,
      cell: (t) => (t.failureGroup === 'REFERENCE' ? <span className="text-subtle">—</span> : <span className={cn('whitespace-nowrap', t.remainingRetries === 0 && 'text-brand-ink')}>{`${t.retryCount} / ${t.maxRetries}`}</span>),
    },
    { key: 'aksi', header: 'Aksi', align: 'right', mobileHidden: true, cell: (t) => rowActions(t) },
  ]

  const count = (n: number | undefined) => (n === undefined ? '' : ` · ${formatNumber(n)}`)
  const tabs: { value: Tab; label: string }[] = [
    { value: 'ALL', label: `Semua${count(s?.total)}` },
    { value: 'TIMEOUT', label: `Timeout biller${count(s?.byGroup.TIMEOUT)}` },
    { value: 'BALANCE', label: `Saldo tidak cukup${count(s?.byGroup.BALANCE)}` },
    { value: 'REFERENCE', label: `Referensi tidak valid${count(s?.byGroup.REFERENCE)}` },
    ...(s?.byGroup.OTHER ? [{ value: 'OTHER' as const, label: `Lainnya${count(s.byGroup.OTHER)}` }] : []),
  ]

  return (
    <>
      <PageHeader
        title="Retry Queue & Transaksi Gagal"
        subtitle={`${formatNumber(s?.total ?? 0)} transaksi · maks. 3x retry`}
        actions={
          <>
            <SearchInput
              placeholder="Cari TX, nasabah, biller"
              defaultValue={search}
              label="Cari transaksi"
              onSearch={(q) => {
                setSearch(q)
                resetPaging()
              }}
            />
            <Select
              aria-label="Filter biller"
              className="w-full sm:w-48"
              value={billerId ? String(billerId) : ''}
              onChange={(v) => {
                setParams(v ? { billerId: v } : {})
                resetPaging()
              }}
              placeholder="Semua biller"
              options={(s?.billers ?? []).map((b) => ({ value: String(b.billerId), label: `${b.billerName} · ${b.count}` }))}
            />
            {!!s?.total && (
              <Button
                icon={<RotateCw className="size-4" />}
                loading={processQueue.isPending}
                onClick={() => processQueue.mutate(undefined, { onSuccess: (r) => toastSuccess('Retry Queue diproses', `${r.processedCount} diproses · ${r.succeededCount} sukses · ${r.requeuedCount} antre ulang · ${r.failedCount} gagal`) })}
              >
                Trigger Retry Queue ({formatNumber(s.total)})
              </Button>
            )}
          </>
        }
      />

      {s?.topTimeout && (() => {
        const topHealth = health.data?.find((h) => h.billerId === s.topTimeout?.billerId)
        const recovering = Boolean(topHealth?.isRecovering)
        return (
          <div
            role="alert"
            className={cn(
              'flex flex-col gap-2 rounded-2xl px-4 py-3.5 text-[13px] font-semibold ring-1 ring-inset sm:flex-row sm:items-center sm:gap-3',
              recovering ? 'bg-warning-soft/70 ring-warning/30' : 'bg-[#fef1ea] ring-brand-soft',
            )}
          >
            {recovering ? (
              <CheckCircle2 className="size-5 shrink-0 text-success" />
            ) : (
              <AlertTriangle className="size-5 shrink-0 text-brand-ink" />
            )}
            <p className="flex-1 leading-[19.5px]">
              <b className="font-black">{formatNumber(s.topTimeout.count)} transaksi</b> tertahan karena timeout biller {s.topTimeout.billerName} sejak {formatSinceWIB(s.topTimeout.since)} WIB. Idempotency key dipertahankan, jadi retry tidak menyebabkan debet ganda.
              {recovering && topHealth && (
                <span className="text-success">
                  {' '}
                  Partner sudah mulai pulih ({formatNumber(topHealth.consecutiveSuccesses)} sukses beruntun
                  {topHealth.lastSuccessAt ? `, terakhir ${formatTimeWIB(topHealth.lastSuccessAt)} WIB` : ''}) — aman untuk Trigger Retry Queue.
                </span>
              )}
            </p>
            <Link to={`/admin/incidents?billerId=${s.topTimeout.billerId}`} className="flex shrink-0 items-center gap-1 text-[13px] font-bold text-brand-ink">
              Lihat insiden <ArrowRight className="size-4" />
            </Link>
          </div>
        )
      })()}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented
          label="Filter alasan kegagalan"
          value={tab}
          onChange={(v) => {
            setTab(v)
            resetPaging()
          }}
          options={tabs}
        />
        {selected.size > 0 && (
          <div className="flex items-center gap-3 text-xs font-semibold text-muted">
            {selected.size} transaksi dipilih
            <Button variant="dark" size="sm" loading={bulkRunning} icon={<RotateCw className="size-3.5" />} onClick={bulkRetry}>
              Retry Now ({selected.size})
            </Button>
          </div>
        )}
      </div>

      <DataTable
        columns={columns}
        rows={query.data?.items}
        rowKey={(t) => t.transactionId}
        isLoading={query.isPending}
        error={query.error}
        onRetry={() => query.refetch()}
        meta={query.data?.meta}
        onPageChange={(p) => {
          setPage(p)
          setSelected(new Set())
        }}
        onLimitChange={(n) => {
          setLimit(n)
          resetPaging()
        }}
        pageNoun="transaksi"
        rowClassName={(t) => (selected.has(t.transactionId) ? 'bg-teal-soft' : undefined)}
        mobileTitle={(t) => <span className="font-mono text-xs">{txCode(t)}</span>}
        mobileActions={(t) => rowActions(t)}
        empty={{
          title: search || billerId || tab !== 'ALL' ? 'Tidak ada transaksi yang cocok' : 'Retry Queue kosong',
          message: search || billerId || tab !== 'ALL' ? 'Ubah kata kunci atau filter.' : 'Tidak ada transaksi tertahan. Semua batch berjalan normal.',
        }}
      />

      {inspect && <InspectDrawer key={inspect.transactionId} tx={inspect} onClose={() => setInspect(null)} />}
    </>
  )
}
