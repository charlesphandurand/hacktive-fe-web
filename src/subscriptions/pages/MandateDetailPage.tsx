import { toastSuccess } from '../../stores/useUiStore'
import { ArrowLeft, Pause, Play, ReceiptText, XOctagon } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { PageHeader } from '../../components/layout/AppShell'
import { StatusBadge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card, CardHeader } from '../../components/ui/Card'
import { DataTable, type Column } from '../../components/ui/DataTable'
import { QueryState } from '../../components/ui/Feedback'
import { Field, Textarea } from '../../components/ui/Form'
import { Modal } from '../../components/ui/Overlay'
import { CATEGORY_LABEL } from '../../lib/constants'
import { formatDateTimeWIB, formatDateWIB } from '../../lib/date'
import { formatIDR } from '../../lib/money'
import { BillerAvatar } from '../../billers/components/BillerAvatar'
import { ReceiptModal } from '../../transactions/components/ReceiptModal'
import type { MandateStatus } from '../../types/database.types'
import type { MandateTransactionSummary } from '../../types/feature.types'
import { BiometricBadge } from '../components/BiometricBadge'
import { useMandateDetail, useUpdateMandateStatus } from '../subscriptions.queries'

const ACTION: Record<MandateStatus, { title: string; desc: string; cta: string }> = {
  PAUSED: { title: 'Jeda langganan?', desc: 'Autodebet tidak dijalankan selama dijeda. Anda bisa melanjutkannya kapan saja.', cta: 'Jeda' },
  ACTIVE: { title: 'Lanjutkan langganan?', desc: 'Autodebet kembali berjalan pada tanggal tagih berikutnya.', cta: 'Lanjutkan' },
  TERMINATED: { title: 'Hentikan langganan permanen?', desc: 'Mandat yang dihentikan tidak bisa diaktifkan kembali. Untuk berlangganan lagi, daftar ulang lewat wondr Mobile.', cta: 'Hentikan' },
}

export default function MandateDetailPage() {
  const id = Number(useParams().mandateId)
  const query = useMandateDetail(id)
  const update = useUpdateMandateStatus(id)
  const [target, setTarget] = useState<MandateStatus | null>(null)
  const [reason, setReason] = useState('')
  const [receiptId, setReceiptId] = useState<number | null>(null)

  const txColumns: Column<MandateTransactionSummary>[] = [
    { key: 'at', header: 'Waktu', cell: (t) => formatDateTimeWIB(t.executedAt) },
    { key: 'total', header: 'Total', align: 'right', cell: (t) => formatIDR(t.totalDebited, 0) },
    { key: 'status', header: 'Status', cell: (t) => <StatusBadge status={t.status} /> },
    { key: 'reason', header: 'Keterangan', cell: (t) => t.failureReason ?? '—' },
    {
      key: 'r',
      header: '',
      align: 'right',
      mobileHidden: true,
      cell: (t) => (
        <Button size="sm" variant="secondary" icon={<ReceiptText className="size-3.5" />} onClick={() => setReceiptId(t.transactionId)}>
          E-Receipt
        </Button>
      ),
    },
  ]

  return (
    <>
      <Link to="/app/subscriptions" className="flex w-fit items-center gap-1.5 text-xs font-bold text-muted hover:text-ink">
        <ArrowLeft className="size-3.5" /> Kembali ke Langganan
      </Link>
      <QueryState query={query}>
        {(m) => (
          <>
            <PageHeader
              title={m.billerName}
              subtitle={`Mandat #${m.mandateId} · ${CATEGORY_LABEL[m.category]} · ${m.billingNature === 'FIXED' ? 'Tagihan tetap' : 'Tagihan dinamis'}`}
              actions={
                m.status !== 'TERMINATED' && (
                  <>
                    {m.status === 'ACTIVE' ? (
                      <Button variant="secondary" icon={<Pause className="size-4" />} onClick={() => setTarget('PAUSED')}>
                        Jeda
                      </Button>
                    ) : (
                      <Button icon={<Play className="size-4" />} onClick={() => setTarget('ACTIVE')}>
                        Lanjutkan
                      </Button>
                    )}
                    <Button variant="danger" icon={<XOctagon className="size-4" />} onClick={() => setTarget('TERMINATED')}>
                      Hentikan
                    </Button>
                  </>
                )
              }
            />
            <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
              <Card className="flex flex-col gap-4 p-5">
                <div className="flex items-center gap-3">
                  <BillerAvatar category={m.category} size={48} />
                  <div className="flex-1">
                    <p className="text-2xl font-extrabold">{formatIDR(m.estimatedTotal)}</p>
                    <p className="text-xs text-muted">Estimasi debet per tanggal {m.billingCycleDay} setiap bulan</p>
                  </div>
                  <StatusBadge status={m.status} />
                </div>
                <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {(
                    [
                      ['Tagihan terakhir', formatIDR(m.lastDetectedAmount)],
                      ['Biaya BNI', formatIDR(m.bniFee)],
                      ['No. pelanggan', m.customerRefNumber],
                      ['Rekening', `${m.account.accountNumber} · ${m.account.accountType}`],
                      ['Status biller', m.biller.status],
                      ['Didaftarkan', formatDateWIB(m.createdAt)],
                    ] as const
                  ).map(([k, v]) => (
                    <div key={k} className="rounded-2xl bg-canvas p-3">
                      <dt className="text-[11px] font-semibold text-muted">{k}</dt>
                      <dd className="text-sm font-bold break-words">{v}</dd>
                    </div>
                  ))}
                </dl>
              </Card>
              <Card className="flex flex-col gap-3 p-5">
                <h2 className="text-base font-bold">Otorisasi mandat</h2>
                <BiometricBadge verified={m.isBiometricVerified} />
                <p className="text-xs text-muted">Persetujuan autodebet ditandatangani kunci biometrik perangkat Anda di aplikasi wondr Mobile. Web hanya menampilkan statusnya.</p>
              </Card>
            </div>
            <Card>
              <CardHeader title="Riwayat debet terbaru" />
            </Card>
            <DataTable columns={txColumns} rows={m.recentTransactions} rowKey={(t) => t.transactionId} mobileActions={(t) => txColumns[4].cell(t)} empty={{ title: 'Belum ada debet', message: 'Debet pertama dijalankan pada tanggal tagih berikutnya.' }} />
          </>
        )}
      </QueryState>

      <Modal
        open={target !== null}
        onClose={() => setTarget(null)}
        title={target ? ACTION[target].title : ''}
        subtitle={target ? ACTION[target].desc : ''}
        footer={
          <>
            <Button variant="secondary" onClick={() => setTarget(null)}>
              Batal
            </Button>
            <Button
              variant={target === 'TERMINATED' ? 'danger' : 'primary'}
              loading={update.isPending}
              onClick={() =>
                target &&
                update.mutate(
                  { status: target, reason: reason.trim() || undefined },
                  {
                    onSuccess: () => {
                      toastSuccess('Status langganan diperbarui', ACTION[target].cta)
                      setTarget(null)
                      setReason('')
                    },
                  },
                )
              }
            >
              {target ? ACTION[target].cta : ''}
            </Button>
          </>
        }
      >
        <Field label="Alasan (opsional)" hint={`${reason.length}/200`}>
          {(fid) => <Textarea id={fid} maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} />}
        </Field>
      </Modal>
      <ReceiptModal transactionId={receiptId} onClose={() => setReceiptId(null)} />
    </>
  )
}
