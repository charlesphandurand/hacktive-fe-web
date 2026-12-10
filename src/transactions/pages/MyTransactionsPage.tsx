import { ReceiptText } from 'lucide-react'
import { useState } from 'react'
import { PageHeader } from '../../components/layout/AppShell'
import { StatusBadge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { DataTable, type Column } from '../../components/ui/DataTable'
import { Input, Select } from '../../components/ui/Form'
import { TRANSACTION_STATUSES } from '../../lib/constants'
import { formatDateTimeWIB } from '../../lib/date'
import { formatIDR } from '../../lib/money'
import type { Transaction, TransactionStatus } from '../../types/database.types'
import { ReceiptModal } from '../components/ReceiptModal'
import { useMyTransactions } from '../transactions.queries'

const STATUS_LABEL: Record<TransactionStatus, string> = { PENDING: 'Pending', SUCCESS: 'Sukses', FAILED: 'Gagal', RETRY_QUEUE: 'Dalam antrean retry' }

export default function MyTransactionsPage() {
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState<TransactionStatus | ''>('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [receiptId, setReceiptId] = useState<number | null>(null)
  const query = useMyTransactions({ page, limit: 20, status: status || undefined, fromDate: fromDate || undefined, toDate: toDate || undefined })

  const receiptBtn = (t: Transaction) => (
    <Button size="sm" variant="secondary" icon={<ReceiptText className="size-3.5" />} onClick={() => setReceiptId(t.transactionId)}>
      E-Receipt
    </Button>
  )

  const columns: Column<Transaction>[] = [
    { key: 'at', header: 'Waktu', sortValue: (t) => t.executedAt, cell: (t) => formatDateTimeWIB(t.executedAt) },
    { key: 'biller', header: 'Biller', mobileHidden: true, cell: (t) => <span className="font-bold">{t.billerName ?? '—'}</span> },
    { key: 'ref', header: 'No. pelanggan', cell: (t) => t.customerRefNumber ?? '—' },
    { key: 'amount', header: 'Tagihan', align: 'right', cell: (t) => formatIDR(t.amount, 0) },
    { key: 'fee', header: 'Biaya', align: 'right', cell: (t) => formatIDR(t.feeAmount, 0) },
    { key: 'total', header: 'Total', align: 'right', sortValue: (t) => t.totalDebited, cell: (t) => <b>{formatIDR(t.totalDebited, 0)}</b> },
    { key: 'status', header: 'Status', cell: (t) => <StatusBadge status={t.status} /> },
    { key: 'aksi', header: '', align: 'right', mobileHidden: true, cell: receiptBtn },
  ]

  const reset = () => setPage(1)
  return (
    <>
      <PageHeader title="Riwayat Autodebet & E-Receipt" subtitle="Seluruh debet otomatis dari mandat langganan Anda (zona waktu WIB)." />
      <DataTable
        columns={columns}
        rows={query.data?.items}
        rowKey={(t) => t.transactionId}
        isLoading={query.isPending}
        error={query.error}
        onRetry={() => query.refetch()}
        meta={query.data?.meta}
        onPageChange={setPage}
        mobileTitle={(t) => t.billerName ?? '—'}
        mobileActions={receiptBtn}
        empty={{ title: 'Belum ada transaksi', message: 'Transaksi muncul setelah batch autodebet pertama berjalan pada tanggal tagih.' }}
        toolbar={
          <>
            <Select aria-label="Filter status" value={status} onChange={(e) => (setStatus(e.target.value as TransactionStatus | ''), reset())} placeholder="Semua status" options={TRANSACTION_STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s] }))} className="w-auto" />
            <Input aria-label="Dari tanggal" type="date" value={fromDate} max={toDate || undefined} onChange={(e) => (setFromDate(e.target.value), reset())} className="h-10 w-auto rounded-full" />
            <Input aria-label="Sampai tanggal" type="date" value={toDate} min={fromDate || undefined} onChange={(e) => (setToDate(e.target.value), reset())} className="h-10 w-auto rounded-full" />
          </>
        }
      />
      <ReceiptModal transactionId={receiptId} onClose={() => setReceiptId(null)} />
    </>
  )
}
