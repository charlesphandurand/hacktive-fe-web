import { AlertTriangle, ArrowRight, Wrench } from 'lucide-react'
import { useState } from 'react'
import { StatusBadge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { toastSuccess } from '../../stores/useUiStore'
import { Modal } from '../../components/ui/Overlay'
import { CATEGORY_LABEL } from '../../lib/constants'
import type { AdminBiller, BillerStatus } from '../../types/database.types'
import { useSetBillerStatus } from '../billers.queries'

const LABEL: Record<BillerStatus, string> = { ACTIVE: 'Aktif', MAINTENANCE: 'Maintenance', INACTIVE: 'Nonaktif' }

const IMPACT: Record<BillerStatus, string[]> = {
  MAINTENANCE: [
    'Circuit breaker terbuka: biller tidak bisa didaftarkan mandat baru di aplikasi wondr.',
    'Batch autodebet harian menunda penagihan biller ini.',
    'Transaksi di Retry Queue tetap tertahan; idempotency key dipertahankan, tidak ada debet ganda.',
  ],
  ACTIVE: ['Circuit breaker ditutup: biller kembali tampil di katalog nasabah.', 'Batch autodebet berikutnya memproses tagihan biller ini.'],
  INACTIVE: ['Biller disembunyikan dari katalog nasabah (soft delete).', 'Mandat aktif tidak lagi ditagihkan ke biller ini.'],
}

/** Figma "Ubah status Netflix ke Maintenance?" dialog — Maintenance circuit breaker. */
export function BillerStatusModal({ biller, target, onClose }: { biller: AdminBiller | null; target: BillerStatus; onClose: () => void }) {
  const [confirmed, setConfirmed] = useState(false)
  const mutation = useSetBillerStatus()
  if (!biller) return null

  const submit = () =>
    mutation.mutate(
      { id: biller.billerId, status: target },
      {
        onSuccess: () => {
          toastSuccess(`Status ${biller.displayName} diubah`, `${LABEL[biller.status]} → ${LABEL[target]}`)
          onClose()
        },
      },
    )

  return (
    <Modal
      open
      onClose={onClose}
      icon={<Wrench />}
      title={`Ubah status ${biller.displayName} ke ${LABEL[target]}?`}
      subtitle={
        <span>
          <code className="font-mono">{biller.billerCode}</code> · {CATEGORY_LABEL[biller.category]} · {biller.billingNature === 'FIXED' ? 'Fixed' : 'Dynamic'}
        </span>
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Batal
          </Button>
          <Button variant={target === 'ACTIVE' ? 'primary' : 'danger'} icon={<Wrench className="size-4" />} loading={mutation.isPending} disabled={!confirmed} onClick={submit}>
            Ubah ke {LABEL[target]}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-canvas p-3 text-xs font-semibold text-muted">
          Status saat ini <StatusBadge status={biller.status} /> <ArrowRight className="size-3.5" /> <StatusBadge status={target} />
        </div>
        <div className="rounded-2xl bg-danger-soft/60 p-4 ring-1 ring-brand-soft">
          <p className="flex items-center gap-2 text-sm font-bold text-brand-ink">
            <AlertTriangle className="size-4" /> Dampak perubahan
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-ink-2">
            {IMPACT[target].map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>
        <label className="flex items-start gap-2 text-xs font-semibold text-ink-2">
          <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-0.5 size-4 accent-ink" />
          Saya memahami dampak perubahan ini dan tindakan tercatat di audit log.
        </label>
      </div>
    </Modal>
  )
}
