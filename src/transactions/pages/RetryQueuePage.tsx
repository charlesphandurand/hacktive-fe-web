import { AlertTriangle, ArrowRight, CheckCircle2, Circle, Search, RotateCw } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { PageHeader } from '../../components/layout/AppShell'
import { StatusBadge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { DataTable, type Column } from '../../components/ui/DataTable'
import { toastSuccess } from '../../stores/useUiStore'
import { SearchInput, Segmented, Select } from '../../components/ui/Form'
import { Drawer } from '../../components/ui/Overlay'
import { cn } from '../../components/ui/cn'
import { CATEGORY_LABEL } from '../../lib/constants'
import { formatDateTimeWIB, formatSinceWIB, formatTimeWIB, WIB_TZ } from '../../lib/date'
import { formatIDR, formatNumber } from '../../lib/money'
import { defaultPageSize } from '../../lib/pagination'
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

function InspectDrawer({ tx, onClose }: { tx: RetryQueueItem | null; onClose: () => void }) {
  const [action, setAction] = useState<'retry' | 'auto'>('retry')
  const [ack, setAck] = useState(false)
  const retry = useRetryOne()
  if (!tx) return null
  const retryable = canRetry(tx)

  const confirm = () => {
    if (action === 'auto') return onClose()
    retry.mutate(tx.transactionId, {
      onSuccess: (r) => {
        toastSuccess(r.status === 'SUCCESS' ? 'Retry berhasil' : 'Retry dieksekusi', `TX #${r.transactionId} → ${r.status}`)
        onClose()
      },
    })
  }

  return (
    <Drawer
      open
      onClose={onClose}
      icon={<BillerAvatar category={tx.category ?? 'STREAMING'} />}
      title="Detail Pengecualian"
      subtitle={<span className="font-mono">{txCode(tx)} · {tx.billerName ?? tx.billerCode}</span>}
      footer={
        <>
          <label className="mr-auto flex max-w-xs items-start gap-2 text-xs font-semibold text-ink-2">
            <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} className="mt-0.5 size-4 accent-ink" />
            Saya memahami tindakan ini dicatat di audit log.
          </label>
          <Button variant="secondary" onClick={onClose}>
            Batal
          </Button>
          <Button icon={<RotateCw className="size-4" />} loading={retry.isPending} disabled={!ack || (action === 'retry' && !retryable)} onClick={confirm}>
            {action === 'retry' ? 'Konfirmasi & Retry' : 'Konfirmasi'}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap gap-2">
          <StatusBadge status={tx.status} />
          <span className="rounded-full bg-danger-soft px-2.5 py-0.5 text-xs font-bold text-danger">{GROUP[tx.failureGroup].label}</span>
          {tx.responseCode && <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-bold text-brand-ink">HTTP {tx.responseCode}</span>}
        </div>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-3">
          {(
            [
              ['Nasabah', tx.customerName ?? '—'],
              ['Rekening', tx.accountNumber ?? '—'],
              ['Mandat', `#${tx.mandateId}`],
              ['No. pelanggan', tx.customerRefNumber ?? '—'],
              ['Biller', `${tx.billerName ?? '—'}${tx.category ? ` · ${CATEGORY_LABEL[tx.category]}` : ''}`],
              ['Nominal', formatIDR(tx.amount)],
              ['Fee', formatIDR(tx.feeAmount)],
              ['Total', formatIDR(tx.totalDebited)],
              ['Retry', `${tx.retryCount} / ${tx.maxRetries}`],
              ['Dieksekusi', formatDateTimeWIB(tx.executedAt)],
            ] as const
          ).map(([k, v]) => (
            <div key={k}>
              <dt className="text-[11px] font-semibold text-muted">{k}</dt>
              <dd className="font-bold break-words">{v}</dd>
            </div>
          ))}
        </dl>
        {tx.failureReason && (
          <div className="rounded-2xl bg-danger-soft/60 p-4 ring-1 ring-brand-soft">
            <p className="flex items-center gap-2 text-sm font-bold text-brand-ink">
              <AlertTriangle className="size-4" /> Alasan kegagalan
            </p>
            <p className="mt-1 text-xs text-ink-2">{tx.failureReason}</p>
          </div>
        )}
        <p className="rounded-xl bg-canvas p-3 font-mono text-[11px] break-all text-muted">Idempotency key: {tx.idempotencyKey}</p>

        <div role="radiogroup" aria-label="Tindakan admin" className="flex flex-col gap-2">
          <p className="text-sm font-bold">Tindakan admin</p>
          {(
            [
              ['retry', 'Retry Now', retryable ? 'Idempotency key dipertahankan · tidak ada debet ganda' : tx.failureGroup === 'REFERENCE' ? 'Tidak tersedia: nomor pelanggan perlu diperbaiki nasabah' : 'Tidak tersedia: kuota retry habis'],
              ['auto', 'Biarkan retry otomatis', 'Diproses pada Trigger Retry Queue berikutnya'],
            ] as const
          ).map(([v, t, d]) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={action === v}
              onClick={() => setAction(v)}
              className={cn('flex items-start gap-3 rounded-2xl p-3 text-left ring-[1.5px] ring-inset', action === v ? 'bg-teal-soft ring-ink' : 'ring-line')}
            >
              {action === v ? <CheckCircle2 className="mt-0.5 size-4" /> : <Circle className="mt-0.5 size-4 text-subtle" />}
              <span>
                <span className="block text-sm font-bold">{t}</span>
                <span className="block text-xs text-muted">{d}</span>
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
  const [tab, setTab] = useState<Tab>('ALL')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(defaultPageSize)
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [inspect, setInspect] = useState<RetryQueueItem | null>(null)
  const [bulkRunning, setBulkRunning] = useState(false)
  const query = useRetryQueue({ page, limit, status: 'RETRY_QUEUE', reason: tab === 'ALL' ? undefined : tab, billerId, search: search || undefined })
  const summary = useRetryQueueSummary()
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
        <Button size="sm" disabled={!canRetry(t)} loading={retry.isPending && retry.variables === t.transactionId} icon={<RotateCw className="size-3.5" />} onClick={() => retry.mutate(t.transactionId, { onSuccess: (r) => toastSuccess('Retry dieksekusi', `TX #${r.transactionId} → ${r.status}`) })}>
          Retry Now
        </Button>
        <Button size="sm" variant="secondary" aria-label={`Inspect ${txCode(t)}`} title="Inspect" icon={<Search className="size-3.5" />} onClick={() => setInspect(t)} />
      </div>
    )
  }

  const columns: Column<RetryQueueItem>[] = [
    {
      key: 'sel',
      header: '',
      mobileHidden: true,
      cell: (t) => <input type="checkbox" aria-label={`Pilih ${txCode(t)}`} disabled={!canRetry(t)} checked={selected.has(t.transactionId)} onChange={() => toggle(t.transactionId)} className="size-4 accent-ink" />,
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
        subtitle={`${formatNumber(s?.total ?? 0)} transaksi butuh penanganan · maks. 3x retry per transaksi`}
        actions={
          <>
            <SearchInput
              placeholder="Cari TX, nasabah, biller"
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
            <Button
              icon={<RotateCw className="size-4" />}
              loading={processQueue.isPending}
              disabled={!s?.total}
              onClick={() => processQueue.mutate(undefined, { onSuccess: (r) => toastSuccess('Retry Queue diproses', `${r.processedCount} diproses · ${r.succeededCount} sukses · ${r.requeuedCount} antre ulang · ${r.failedCount} gagal`) })}
            >
              Trigger Retry Queue ({formatNumber(s?.total ?? 0)})
            </Button>
          </>
        }
      />

      {s?.topTimeout && (
        <div role="alert" className="flex flex-col gap-2 rounded-2xl bg-[#fef1ea] px-4 py-3.5 text-[13px] font-semibold ring-1 ring-brand-soft ring-inset sm:flex-row sm:items-center sm:gap-3">
          <AlertTriangle className="size-5 shrink-0 text-brand-ink" />
          <p className="flex-1 leading-[19.5px]">
            <b className="font-black">{formatNumber(s.topTimeout.count)} transaksi</b> tertahan karena timeout biller {s.topTimeout.billerName} sejak {formatSinceWIB(s.topTimeout.since)} WIB. Idempotency key dipertahankan, jadi retry tidak menyebabkan debet ganda.
          </p>
          <Link to={`/admin/incidents?billerId=${s.topTimeout.billerId}`} className="flex shrink-0 items-center gap-1 text-[13px] font-bold text-brand-ink">
            Lihat insiden <ArrowRight className="size-4" />
          </Link>
        </div>
      )}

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
