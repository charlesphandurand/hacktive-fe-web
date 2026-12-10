import { FileSearch, ShieldCheck, Smartphone } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { PageHeader } from '../../components/layout/AppShell'
import { Badge, StatusBadge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card, CardHeader } from '../../components/ui/Card'
import { DataTable, type Column } from '../../components/ui/DataTable'
import { EmptyState, QueryState } from '../../components/ui/Feedback'
import { Input, Segmented } from '../../components/ui/Form'
import { formatDateTimeWIB } from '../../lib/date'
import { formatIDR } from '../../lib/money'
import type { Transaction } from '../../types/database.types'
import type { AuditTrail } from '../../types/feature.types'
import { useAuditTrail } from '../transactions.queries'

const txColumns: Column<Transaction>[] = [
  { key: 'id', header: 'TX', sortValue: (t) => t.transactionId, cell: (t) => <span className="font-mono text-xs">#{t.transactionId}</span> },
  { key: 'at', header: 'Waktu', sortValue: (t) => t.executedAt, cell: (t) => formatDateTimeWIB(t.executedAt) },
  { key: 'biller', header: 'Biller', cell: (t) => t.billerName ?? '—' },
  { key: 'total', header: 'Total didebet', align: 'right', cell: (t) => formatIDR(t.totalDebited) },
  { key: 'status', header: 'Status', cell: (t) => <StatusBadge status={t.status} /> },
  { key: 'rc', header: 'RC', cell: (t) => t.responseCode ?? '—' },
  { key: 'retry', header: 'Retry', align: 'center', cell: (t) => t.retryCount },
  { key: 'key', header: 'Idempotency key', cell: (t) => <span className="font-mono text-[11px] text-muted">{t.idempotencyKey}</span> },
]

type Mandate = AuditTrail['mandates'][number]
const mandateColumns: Column<Mandate>[] = [
  { key: 'id', header: 'Mandat', cell: (m) => <span className="font-mono text-xs">#{m.mandateId}</span> },
  { key: 'biller', header: 'Biller', cell: (m) => m.billerName ?? m.billerCode ?? '—' },
  { key: 'ref', header: 'No. pelanggan', cell: (m) => m.customerRefNumber },
  { key: 'day', header: 'Tgl tagih', align: 'center', cell: (m) => m.billingCycleDay },
  { key: 'amount', header: 'Tagihan terakhir', align: 'right', cell: (m) => formatIDR(m.lastDetectedAmount, 0) },
  {
    key: 'bio',
    header: 'Otorisasi',
    // Read-only: biometric enrollment/verification is mobile-only
    cell: (m) =>
      m.isBiometricVerified ? (
        <Badge tone="info">
          <Smartphone className="size-3" /> Terverifikasi via wondr Mobile
        </Badge>
      ) : (
        <Badge tone="warning">Belum terverifikasi</Badge>
      ),
  },
  { key: 'status', header: 'Status', cell: (m) => <StatusBadge status={m.status} /> },
]

export default function AuditPage() {
  const [by, setBy] = useState<'cif' | 'accountNumber'>('cif')
  const [value, setValue] = useState('')
  const [search, setSearch] = useState<{ cif?: string; accountNumber?: string } | null>(null)
  const query = useAuditTrail(search)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const v = value.trim()
    if (v) setSearch({ [by]: v })
  }

  return (
    <>
      <PageHeader title="Audit Log Transaksi" subtitle="Telusuri nasabah, rekening, mandat, dan seluruh debet berdasarkan CIF atau nomor rekening." />
      <Card className="p-4">
        <form onSubmit={submit} className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Segmented label="Cari berdasarkan" value={by} onChange={setBy} options={[{ value: 'cif', label: 'CIF' }, { value: 'accountNumber', label: 'No. rekening' }]} />
          <Input aria-label={by === 'cif' ? 'Nomor CIF' : 'Nomor rekening'} value={value} onChange={(e) => setValue(e.target.value)} maxLength={30} placeholder={by === 'cif' ? 'CIF0000001' : '1234567890'} className="h-10 flex-1 rounded-full" />
          <Button type="submit" icon={<FileSearch className="size-4" />} disabled={!value.trim()}>
            Telusuri
          </Button>
        </form>
      </Card>

      {!search ? (
        <Card>
          <EmptyState icon={<FileSearch />} title="Masukkan CIF atau nomor rekening" message="Hasil audit menampilkan profil nasabah, rekening, mandat, dan riwayat debet lengkap." />
        </Card>
      ) : (
        <QueryState query={query}>
          {(a) => (
            <>
              <Card className="grid gap-3 p-5 sm:grid-cols-4">
                {(
                  [
                    ['Nasabah', a.customer.fullName],
                    ['CIF', a.customer.cifNumber],
                    ['Email', a.customer.email],
                    ['Telepon', a.customer.phoneNumber],
                  ] as const
                ).map(([k, v]) => (
                  <div key={k}>
                    <p className="text-[11px] font-semibold text-muted">{k}</p>
                    <p className="font-bold break-words">{v}</p>
                  </div>
                ))}
                <div className="flex flex-wrap gap-2 sm:col-span-4">
                  <StatusBadge status={a.customer.status} />
                  {a.accounts.map((acc) => (
                    <Badge key={acc.accountId} tone="neutral">
                      <ShieldCheck className="size-3" /> {acc.accountNumber} · {acc.accountType} · {formatIDR(acc.balance, 0)}
                    </Badge>
                  ))}
                </div>
              </Card>
              <Card>
                <CardHeader title="Mandat langganan" subtitle={`${a.mandates.length} mandat`} />
              </Card>
              <DataTable columns={mandateColumns} rows={a.mandates} rowKey={(m) => m.mandateId} empty={{ title: 'Tidak ada mandat' }} />
              <Card>
                <CardHeader title="Riwayat debet" subtitle={`${a.transactions.length} transaksi`} />
              </Card>
              <DataTable columns={txColumns} rows={a.transactions} rowKey={(t) => t.transactionId} empty={{ title: 'Belum ada transaksi' }} />
            </>
          )}
        </QueryState>
      )}
    </>
  )
}
