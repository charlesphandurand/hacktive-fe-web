import { AlertTriangle, CheckCircle2, Circle, Search, RotateCw } from 'lucide-react'
import { useState } from 'react'
import { PageHeader } from '../../components/layout/AppShell'
import { StatusBadge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { DataTable, type Column } from '../../components/ui/DataTable'
import { toastSuccess } from '../../stores/useUiStore'
import { Segmented } from '../../components/ui/Form'
import { Drawer } from '../../components/ui/Overlay'
import { cn } from '../../components/ui/cn'
import { CATEGORY_LABEL } from '../../lib/constants'
import { formatDateTimeWIB, formatTimeWIB } from '../../lib/date'
import { formatIDR, formatNumber } from '../../lib/money'
import { BillerAvatar } from '../../billers/components/BillerAvatar'
import type { RetryQueueItem } from '../../types/feature.types'
import { useBatchToday, useProcessRetryQueue, useRetryOne, useRetryQueue } from '../transactions.queries'

type Tab = 'ALL' | 'RETRY_QUEUE' | 'FAILED'

function canRetry(t: RetryQueueItem) {
  return t.status === 'RETRY_QUEUE' && t.remainingRetries > 0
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
      subtitle={<span className="font-mono">TX #{tx.transactionId} · {tx.billerName ?? tx.billerCode}</span>}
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
          {tx.responseCode && <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-bold text-brand-ink">HTTP {tx.responseCode}</span>}
        </div>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-3">
          {(
            [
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
              ['retry', 'Retry Now', retryable ? 'Idempotency key dipertahankan · tidak ada debet ganda' : 'Tidak tersedia: status bukan RETRY_QUEUE atau kuota retry habis'],
              ['auto', 'Biarkan retry otomatis', 'Diproses pada trigger Retry Queue berikutnya'],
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
  const [tab, setTab] = useState<Tab>('ALL')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [inspect, setInspect] = useState<RetryQueueItem | null>(null)
  const [bulkRunning, setBulkRunning] = useState(false)
  const query = useRetryQueue({ page, limit: 20, status: tab === 'ALL' ? undefined : tab })
  const batch = useBatchToday()
  const retry = useRetryOne()
  const processQueue = useProcessRetryQueue()

  const rows = query.data?.items
  const toggle = (id: number) =>
    setSelected((s) => {
      const n = new Set(s)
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

  const columns: Column<RetryQueueItem>[] = [
    {
      key: 'sel',
      header: '',
      mobileHidden: true,
      cell: (t) => <input type="checkbox" aria-label={`Pilih TX ${t.transactionId}`} disabled={!canRetry(t)} checked={selected.has(t.transactionId)} onChange={() => toggle(t.transactionId)} className="size-4 accent-ink" />,
    },
    { key: 'id', header: 'ID Transaksi', sortValue: (t) => t.transactionId, cell: (t) => <span className="font-mono text-xs font-bold">TX-{t.transactionId}</span> },
    { key: 'jam', header: 'Jam', sortValue: (t) => t.executedAt, cell: (t) => formatTimeWIB(t.executedAt) },
    { key: 'acc', header: 'Rekening', cell: (t) => t.accountNumber ?? '—' },
    {
      key: 'biller',
      header: 'Biller',
      cell: (t) => (
        <span className="flex items-center gap-2">
          {t.category && <BillerAvatar category={t.category} size={22} />} {t.billerName ?? t.billerCode ?? '—'}
        </span>
      ),
    },
    { key: 'amount', header: 'Nominal', align: 'right', cell: (t) => formatIDR(t.totalDebited, 0) },
    {
      key: 'reason',
      header: 'Alasan kegagalan',
      cell: (t) => (
        <span className="block max-w-56">
          <span className="flex items-center gap-1.5 font-bold">
            <span className="size-1.5 shrink-0 rounded-full bg-brand" /> <span className="truncate">{t.failureReason ?? t.status}</span>
          </span>
          {t.responseCode && <span className="text-[11px] text-muted">HTTP {t.responseCode}</span>}
        </span>
      ),
    },
    {
      key: 'retry',
      header: 'Retry',
      align: 'center',
      sortValue: (t) => t.retryCount,
      cell: (t) => <span className={t.remainingRetries === 0 ? 'text-brand-ink' : ''}>{`${t.retryCount} / ${t.maxRetries}`}</span>,
    },
    { key: 'aksi', header: 'Aksi', align: 'right', mobileHidden: true, cell: (t) => rowActions(t) },
  ]

  function rowActions(t: RetryQueueItem) {
    return (
      <div className="flex justify-end gap-1.5">
        <Button size="sm" disabled={!canRetry(t)} loading={retry.isPending && retry.variables === t.transactionId} icon={<RotateCw className="size-3.5" />} onClick={() => retry.mutate(t.transactionId, { onSuccess: (r) => toastSuccess('Retry dieksekusi', `TX #${r.transactionId} → ${r.status}`) })}>
          Retry Now
        </Button>
        <Button size="sm" variant="secondary" icon={<Search className="size-3.5" />} onClick={() => setInspect(t)}>
          Inspect
        </Button>
      </div>
    )
  }

  const retryCount = batch.data?.counts.retryQueue ?? 0
  return (
    <>
      <PageHeader
        title="Retry Queue & Transaksi Gagal"
        subtitle={`${formatNumber(query.data?.meta.total ?? 0)} transaksi butuh penanganan · maks. 3x retry per transaksi`}
        actions={
          <Button
            icon={<RotateCw className="size-4" />}
            loading={processQueue.isPending}
            onClick={() => processQueue.mutate(undefined, { onSuccess: (r) => toastSuccess('Retry Queue diproses', `${r.processedCount} diproses · ${r.succeededCount} sukses · ${r.requeuedCount} antre ulang · ${r.failedCount} gagal`) })}
          >
            Trigger Retry Queue ({formatNumber(retryCount)})
          </Button>
        }
      />

      {retryCount > 0 && (
        <Card className="flex items-start gap-2 bg-danger-soft/60 p-4 text-sm ring-1 ring-brand-soft">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-brand-ink" />
          <p>
            <b>{formatNumber(retryCount)} transaksi</b> tertahan hari ini (umumnya timeout biller 504). Idempotency key dipertahankan, jadi retry tidak menyebabkan debet ganda.
          </p>
        </Card>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented
          label="Filter status"
          value={tab}
          onChange={(v) => {
            setTab(v)
            setPage(1)
            setSelected(new Set())
          }}
          options={[
            { value: 'ALL', label: 'Semua' },
            { value: 'RETRY_QUEUE', label: 'Retry Queue' },
            { value: 'FAILED', label: 'Gagal permanen' },
          ]}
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
        rows={rows}
        rowKey={(t) => t.transactionId}
        isLoading={query.isPending}
        error={query.error}
        onRetry={() => query.refetch()}
        meta={query.data?.meta}
        onPageChange={setPage}
        rowClassName={(t) => (selected.has(t.transactionId) ? 'bg-teal-soft' : undefined)}
        mobileActions={(t) => rowActions(t)}
        empty={{ title: 'Retry Queue kosong', message: 'Tidak ada transaksi gagal atau tertahan. Semua batch berjalan normal.' }}
      />

      {inspect && <InspectDrawer key={inspect.transactionId} tx={inspect} onClose={() => setInspect(null)} />}
    </>
  )
}
