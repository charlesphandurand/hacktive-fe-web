import { Pencil, Plus, Power, Trash2, Wrench } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { PageHeader } from '../../components/layout/AppShell'
import { Badge, StatusBadge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { DataTable, type Column } from '../../components/ui/DataTable'
import { toastSuccess } from '../../stores/useUiStore'
import { Select } from '../../components/ui/Form'
import { Modal } from '../../components/ui/Overlay'
import { BILLER_CATEGORIES, BILLER_STATUSES, can, CATEGORY_LABEL } from '../../lib/constants'
import { formatIDR } from '../../lib/money'
import { useAuthStore } from '../../stores/useAuthStore'
import type { AdminBiller, BillerCategory, BillerStatus } from '../../types/database.types'
import { useBillers, useDeleteBiller } from '../billers.queries'
import { BillerAvatar } from '../components/BillerAvatar'
import { BillerStatusModal } from '../components/BillerStatusModal'

const STATUS_LABEL: Record<BillerStatus, string> = { ACTIVE: 'Aktif', MAINTENANCE: 'Maintenance', INACTIVE: 'Nonaktif' }

export default function BillersPage() {
  const role = useAuthStore((s) => s.admin?.role)
  const canWrite = can(role, 'billers:write')
  const canStatus = can(role, 'billers:status')
  const navigate = useNavigate()
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState<BillerCategory | ''>('')
  const [status, setStatus] = useState<BillerStatus | ''>('')
  const [statusTarget, setStatusTarget] = useState<{ biller: AdminBiller; target: BillerStatus } | null>(null)
  const [toDelete, setToDelete] = useState<AdminBiller | null>(null)
  const query = useBillers({ page, limit: 20, search: search || undefined, category: category || undefined, status: status || undefined })
  const del = useDeleteBiller()

  const actions = (b: AdminBiller) => (
    <div className="flex justify-end gap-1.5">
      {canStatus && b.status !== 'INACTIVE' && (
        <Button
          size="sm"
          variant={b.status === 'ACTIVE' ? 'secondary' : 'primary'}
          icon={b.status === 'ACTIVE' ? <Wrench className="size-3.5" /> : <Power className="size-3.5" />}
          onClick={() => setStatusTarget({ biller: b, target: b.status === 'ACTIVE' ? 'MAINTENANCE' : 'ACTIVE' })}
        >
          {b.status === 'ACTIVE' ? 'Maintenance' : 'Aktifkan'}
        </Button>
      )}
      {canStatus && b.status === 'INACTIVE' && (
        <Button size="sm" variant="secondary" icon={<Power className="size-3.5" />} onClick={() => setStatusTarget({ biller: b, target: 'ACTIVE' })}>
          Aktifkan
        </Button>
      )}
      {canWrite && (
        <Button size="sm" variant="ghost" aria-label={`Ubah ${b.displayName}`} onClick={() => navigate(`/admin/billers/${b.billerId}/edit`)}>
          <Pencil className="size-3.5" />
        </Button>
      )}
      {canWrite && b.status !== 'INACTIVE' && (
        <Button size="sm" variant="ghost" aria-label={`Nonaktifkan ${b.displayName}`} onClick={() => setToDelete(b)}>
          <Trash2 className="size-3.5 text-brand-ink" />
        </Button>
      )}
    </div>
  )

  const columns: Column<AdminBiller>[] = [
    {
      key: 'biller',
      header: 'Biller',
      sortValue: (b) => b.displayName,
      mobileHidden: true,
      cell: (b) => (
        <div className="flex items-center gap-2.5">
          <BillerAvatar category={b.category} logoUrl={b.logoUrl} />
          <div className="min-w-0">
            <p className="truncate font-bold">{b.displayName}</p>
            <p className="text-[11px] font-medium text-muted">
              {CATEGORY_LABEL[b.category]} · {b.billingNature === 'FIXED' ? 'Fixed' : 'Dynamic'}
            </p>
          </div>
        </div>
      ),
    },
    { key: 'code', header: 'Kode', sortValue: (b) => b.billerCode, cell: (b) => <code className="font-mono text-xs">{b.billerCode}</code> },
    { key: 'amount', header: 'Nominal tetap', align: 'right', cell: (b) => (b.billingNature === 'FIXED' ? formatIDR(b.fixedAmount, 0) : <span className="text-muted">Inquiry</span>) },
    { key: 'bniFee', header: 'Fee BNI', align: 'right', cell: (b) => formatIDR(b.bniFee, 0) },
    { key: 'merchantFee', header: 'Fee merchant', align: 'right', cell: (b) => formatIDR(b.merchantFee, 0) },
    { key: 'regex', header: 'Regex', cell: (b) => (b.regexValidator ? <code className="font-mono text-[11px] text-muted">{b.regexValidator}</code> : <span className="text-subtle">—</span>) },
    { key: 'status', header: 'Status', sortValue: (b) => b.status, cell: (b) => <StatusBadge status={b.status} /> },
    { key: 'aksi', header: 'Aksi', align: 'right', mobileHidden: true, cell: actions },
  ]

  return (
    <>
      <PageHeader
        title="Biller Aktif & Jadwal Recurring"
        subtitle={query.data ? `${query.data.meta.total} biller terhubung via Direct API · circuit breaker per biller` : 'Katalog mitra Direct API'}
        actions={
          canWrite && (
            <Link to="/admin/billers/new">
              <Button icon={<Plus className="size-4" />}>Tambah Biller</Button>
            </Link>
          )
        }
      />
      <DataTable
        columns={columns}
        rows={query.data?.items}
        rowKey={(b) => b.billerId}
        isLoading={query.isPending}
        error={query.error}
        onRetry={() => query.refetch()}
        meta={query.data?.meta}
        onPageChange={setPage}
        onSearch={(q) => {
          setSearch(q)
          setPage(1)
        }}
        searchPlaceholder="Cari biller atau kode"
        rowClassName={(b) => (b.status === 'MAINTENANCE' ? 'bg-warning-soft/40' : undefined)}
        mobileTitle={(b) => (
          <span className="flex items-center gap-2">
            <BillerAvatar category={b.category} logoUrl={b.logoUrl} /> {b.displayName}
            {b.status === 'MAINTENANCE' && <Badge tone="warning">Circuit open</Badge>}
          </span>
        )}
        mobileActions={actions}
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
        toolbar={
          <>
            <Select
              aria-label="Filter kategori"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value as BillerCategory | '')
                setPage(1)
              }}
              placeholder="Semua kategori"
              options={BILLER_CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABEL[c] }))}
              className="w-auto"
            />
            <Select
              aria-label="Filter status"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value as BillerStatus | '')
                setPage(1)
              }}
              placeholder="Semua status"
              options={BILLER_STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s] }))}
              className="w-auto"
            />
          </>
        }
      />

      {statusTarget && <BillerStatusModal biller={statusTarget.biller} target={statusTarget.target} onClose={() => setStatusTarget(null)} />}

      <Modal
        open={toDelete !== null}
        onClose={() => setToDelete(null)}
        icon={<Trash2 />}
        title={`Nonaktifkan ${toDelete?.displayName ?? ''}?`}
        subtitle="Soft delete: status menjadi INACTIVE, data & histori transaksi tetap tersimpan."
        footer={
          <>
            <Button variant="secondary" onClick={() => setToDelete(null)}>
              Batal
            </Button>
            <Button
              variant="danger"
              loading={del.isPending}
              onClick={() =>
                toDelete &&
                del.mutate(toDelete.billerId, {
                  onSuccess: () => {
                    toastSuccess('Biller dinonaktifkan', toDelete.displayName)
                    setToDelete(null)
                  },
                })
              }
            >
              Nonaktifkan
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink-2">Biller tidak akan tampil di katalog nasabah dan tidak ditagihkan pada batch berikutnya. Anda bisa mengaktifkannya kembali kapan saja.</p>
      </Modal>
    </>
  )
}
