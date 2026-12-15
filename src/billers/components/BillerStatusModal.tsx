import { AlertTriangle, ArrowRight, CheckCircle2, Power, Trash2, Wrench } from 'lucide-react'
import { useState } from 'react'
import { StatusBadge } from '../../components/atoms/Badge'
import { Button } from '../../components/atoms/Button'
import { cn } from '../../components/atoms/cn'
import { Field, Select, Textarea } from '../../components/molecules/Form'
import { RangeCalendar } from '../../components/molecules/RangeCalendar'
import { Modal } from '../../components/organisms/Overlay'
import { useBillerHealth } from '../../dashboard/dashboard.queries'
import { CATEGORY_LABEL } from '../../lib/constants'
import { formatDateTimeWIB, formatTimeWIB, shiftDate, todayWIB } from '../../lib/date'
import { formatNumber } from '../../lib/money'
import { toastSuccess } from '../../stores/useUiStore'
import type { AdminBiller, BillerStatus } from '../../types/database.types'
import { useSetBillerStatus } from '../billers.queries'

const LABEL: Record<BillerStatus, string> = { ACTIVE: 'Aktif', MAINTENANCE: 'Maintenance', INACTIVE: 'Nonaktif' }

const REASONS = [
  'Gangguan endpoint mitra (504 Gateway Timeout)',
  'Pemeliharaan terjadwal mitra',
  'Lonjakan transaksi gagal',
  'Permintaan mitra / kontrak',
  'Lainnya',
].map((r) => ({ value: r, label: r }))

/** Reactivation time slots every 30 minutes (WIB). */
const TIMES = Array.from({ length: 48 }, (_, i) => `${String(Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`).map((t) => ({ value: t, label: `${t} WIB` }))

/** "YYYY-MM-DDTHH:mm" typed in WIB -> ISO instant. */
function wibInputToIso(value: string): string {
  return new Date(`${value}:00+07:00`).toISOString()
}

function impactFor(target: BillerStatus, name: string, mandates: number, queued: number): string[] {
  if (target === 'MAINTENANCE')
    return [
      `Tombol daftar mandat ${name} baru di aplikasi wondr dinonaktifkan.`,
      `Batch berikutnya menunda ±${formatNumber(mandates)} penagihan ${name}.`,
      `${formatNumber(queued)} transaksi di Retry Queue tetap tertahan; idempotency key dipertahankan, tidak ada debet ganda.`,
      'Nasabah terdampak menerima notifikasi "Tagihan ditunda sementara".',
    ]
  if (target === 'ACTIVE') return ['Biller kembali tampil di katalog nasabah.', `Batch autodebet berikutnya memproses ±${formatNumber(mandates)} mandat aktif.`]
  return ['Biller disembunyikan dari katalog nasabah (soft delete).', 'Mandat aktif tidak lagi ditagihkan ke biller ini. Data dan histori tetap tersimpan.']
}

/** Figma "Ubah status Netflix ke Maintenance?" — circuit breaker with manual or scheduled reactivation. */
export function BillerStatusModal({ biller, target, onClose }: { biller: AdminBiller; target: BillerStatus; onClose: () => void }) {
  const mutation = useSetBillerStatus()
  const health = useBillerHealth().data?.find((h) => h.billerId === biller.billerId)
  const [reason, setReason] = useState(health?.incidentSince && !health.isRecovering ? REASONS[0].value : '')
  const [note, setNote] = useState('')
  const [mode, setMode] = useState<'manual' | 'scheduled'>('manual')
  const [reactivateAt, setReactivateAt] = useState(`${shiftDate(todayWIB(), 1)}T04:30`)
  const [touched, setTouched] = useState(false)

  const maintenance = target === 'MAINTENANCE'
  const reasonError = maintenance && !reason ? 'Pilih alasan agar tim lain tahu kenapa biller ditahan' : undefined
  const [scheduleError, setScheduleError] = useState<string>()

  const submit = () => {
    setTouched(true)
    // Checked on submit (not render): "now" moves while the dialog is open.
    const lateError = maintenance && mode === 'scheduled' && !(reactivateAt && Date.parse(wibInputToIso(reactivateAt)) > Date.now()) ? 'Pilih waktu setelah sekarang' : undefined
    setScheduleError(lateError)
    if (reasonError || lateError) return
    mutation.mutate(
      {
        id: biller.billerId,
        status: target,
        ...(maintenance ? { reason, note: note.trim() || undefined, reactivateAt: mode === 'scheduled' ? wibInputToIso(reactivateAt) : undefined } : {}),
      },
      {
        onSuccess: (b) => {
          toastSuccess(
            `${biller.displayName}: ${LABEL[biller.status]} → ${LABEL[target]}`,
            b.reactivateAt ? `Aktif kembali otomatis ${formatDateTimeWIB(b.reactivateAt)}` : maintenance ? 'Aktifkan kembali secara manual setelah mitra pulih' : undefined,
          )
          onClose()
        },
      },
    )
  }

  const Icon = target === 'ACTIVE' ? Power : target === 'INACTIVE' ? Trash2 : Wrench
  return (
    <Modal
      open
      size={maintenance ? 'lg' : 'md'}
      onClose={onClose}
      icon={<Icon />}
      title={`Ubah status ${biller.displayName} ke ${LABEL[target]}?`}
      subtitle={
        <span>
          <code className="font-mono">{biller.billerCode}</code> · {CATEGORY_LABEL[biller.category]} · {biller.billingNature === 'FIXED' ? 'Fixed' : 'Dynamic'}
          {health && ` · ${formatNumber(health.activeMandates)} mandat aktif`}
        </span>
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Batal
          </Button>
          <Button variant={target === 'ACTIVE' ? 'primary' : 'danger'} icon={<Icon className="size-4" />} loading={mutation.isPending} onClick={submit}>
            Ubah ke {LABEL[target]}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl bg-canvas p-3 text-xs font-semibold text-muted">
          <span>Status saat ini</span>
          <StatusBadge status={biller.status} /> <ArrowRight className="size-3.5" /> <StatusBadge status={target} />
          {health?.incidentSince && (
            <span className="text-ink-2 sm:ml-auto">
              {health.isRecovering ? 'Insiden awal' : 'Insiden'}: timeout mitra sejak {formatTimeWIB(health.incidentSince)}
            </span>
          )}
        </div>

        {health?.isRecovering && (
          <div className="flex items-start gap-2.5 rounded-2xl bg-success-soft/70 p-3.5 text-xs font-semibold text-success ring-1 ring-success/20">
            <CheckCircle2 className="mt-px size-4 shrink-0" />
            <span>
              Partner sudah pulih ({formatNumber(health.consecutiveSuccesses)} transaksi terakhir sukses
              {health.lastSuccessAt ? `, terakhir ${formatTimeWIB(health.lastSuccessAt)} WIB` : ''}).
              {maintenance && ' Pertimbangkan memproses Retry Queue terlebih dahulu sebelum menahan biller.'}
            </span>
          </div>
        )}

        <div className="rounded-2xl bg-danger-soft/60 p-4 ring-1 ring-brand-soft">
          <p className="flex items-center gap-2 text-sm font-bold text-brand-ink">
            <AlertTriangle className="size-4" /> Dampak perubahan
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-ink-2">
            {impactFor(target, biller.displayName, health?.activeMandates ?? 0, health?.retryQueue ?? 0).map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>

        {maintenance && (
          <>
            {/* Side by side on desktop so the whole form fits without scrolling */}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Alasan" required error={touched ? reasonError : undefined}>
                {(id) => <Select id={id} size="lg" value={reason} onChange={setReason} options={REASONS} placeholder="Pilih alasan" invalid={touched && !!reasonError} />}
              </Field>
              <Field label="Catatan untuk tim" hint="Opsional. Tampil di halaman Insiden Biller.">
                {(id) => <Textarea id={id} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="contoh: Tahan penagihan sampai mitra konfirmasi endpoint pulih." />}
              </Field>
            </div>
            <div role="radiogroup" aria-label="Aktif kembali" className="flex flex-col gap-2">
              <p className="text-xs font-bold text-ink">Aktif kembali</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {(
                  [
                    ['manual', 'Manual', 'Setelah mitra dipulihkan'],
                    ['scheduled', 'Terjadwal', reactivateAt ? formatDateTimeWIB(wibInputToIso(reactivateAt)) : 'Pilih waktu'],
                  ] as const
                ).map(([value, title, desc]) => (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={mode === value}
                    onClick={() => setMode(value)}
                    className={cn('flex items-start gap-3 rounded-2xl p-3 text-left ring-[1.5px] ring-inset', mode === value ? 'bg-teal-soft ring-ink' : 'ring-line hover:bg-canvas')}
                  >
                    <span className={cn('mt-0.5 flex size-[18px] shrink-0 items-center justify-center rounded-full ring-2 ring-inset', mode === value ? 'ring-ink' : 'ring-line')}>
                      {mode === value && <span className="size-2 rounded-full bg-ink" />}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-bold">{title}</span>
                      <span className="block truncate text-xs text-muted">{desc}</span>
                    </span>
                  </button>
                ))}
              </div>
              {mode === 'scheduled' && (
                <Field label="Waktu aktif kembali (WIB)" hint="Biller aktif otomatis pada waktu ini." error={touched ? scheduleError : undefined}>
                  {(id) => (
                    <div className="flex flex-col gap-3 rounded-2xl p-3 ring-[1.5px] ring-inset ring-line">
                      <RangeCalendar
                        single
                        min={todayWIB()}
                        value={{ fromDate: reactivateAt.slice(0, 10), toDate: reactivateAt.slice(0, 10) }}
                        onChange={(r) => setReactivateAt(`${r.toDate}T${reactivateAt.slice(11, 16)}`)}
                      />
                      <Select
                        id={id}
                        aria-label="Jam aktif kembali"
                        size="lg"
                        dropUp
                        invalid={touched && !!scheduleError}
                        value={reactivateAt.slice(11, 16)}
                        onChange={(t) => t && setReactivateAt(`${reactivateAt.slice(0, 10)}T${t}`)}
                        options={TIMES}
                      />
                    </div>
                  )}
                </Field>
              )}
            </div>
          </>
        )}
      </div>
    </Modal>
  )
}
