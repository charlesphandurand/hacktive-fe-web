import { toastSuccess } from '../../stores/useUiStore'
import { BellRing, CalendarClock, Lock, Play, Zap } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { PageHeader } from '../../components/layout/AppShell'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card, CardHeader } from '../../components/ui/Card'
import { EmptyState, ErrorState, SkeletonBlock } from '../../components/ui/Feedback'
import { Field, Input } from '../../components/ui/Form'
import { Modal } from '../../components/ui/Overlay'
import { can } from '../../lib/constants'
import { formatDateTimeWIB, todayWIB } from '../../lib/date'
import { formatIDR, formatNumber } from '../../lib/money'
import { useAuthStore } from '../../stores/useAuthStore'
import type { SchedulerJobName } from '../../types/feature.types'
import { useRunDebits, useRunReminders, useSchedulerStatus } from '../scheduler.queries'

const JOBS: Record<SchedulerJobName, { title: string; cron: string; desc: string; icon: ReactNode }> = {
  DAILY_REMINDERS: { title: 'Scheduler notifikasi H-X', cron: '05:00 WIB', desc: 'Kirim pengingat tagihan sesuai preferensi daysBefore & deteksi kenaikan harga.', icon: <BellRing className="size-5" /> },
  DAILY_AUTO_DEBIT: { title: 'Batch autodebet Hari-H', cron: '05:15 WIB', desc: 'Debet seluruh mandat ACTIVE yang jatuh tempo; gagal timeout 504 masuk Retry Queue.', icon: <Zap className="size-5" /> },
}

function Stat({ k, v }: { k: string; v: ReactNode }) {
  return (
    <div className="rounded-2xl bg-canvas p-3">
      <dt className="text-[11px] font-semibold text-muted">{k}</dt>
      <dd className="text-sm font-extrabold">{v}</dd>
    </div>
  )
}

export default function SchedulerPage() {
  const role = useAuthStore((s) => s.admin?.role)
  const canRun = can(role, 'scheduler:run')
  const status = useSchedulerStatus()
  const runReminders = useRunReminders()
  const runDebits = useRunDebits()
  const [confirm, setConfirm] = useState<SchedulerJobName | null>(null)
  const [targetDate, setTargetDate] = useState(todayWIB())

  const run = () => {
    if (!confirm) return
    const m = confirm === 'DAILY_REMINDERS' ? runReminders : runDebits
    m.mutate(targetDate, {
      onSuccess: () => {
        toastSuccess(`${JOBS[confirm].title} selesai`, `Tanggal bisnis ${targetDate}`)
        setConfirm(null)
      },
    })
  }

  return (
    <>
      <PageHeader title="Monitoring Job Harian" subtitle="Cron Asia/Jakarta: 05:00 pengingat · 05:15 autodebet. Trigger manual memakai lock yang sama dengan cron." />
      {status.isPending ? (
        <Card>
          <SkeletonBlock rows={5} />
        </Card>
      ) : status.isError ? (
        <Card>
          <ErrorState error={status.error} onRetry={() => status.refetch()} />
        </Card>
      ) : (
        <>
          <Card className="flex flex-wrap items-center gap-3 p-4 text-sm font-semibold">
            <CalendarClock className="size-5" />
            Cron {status.data.cronEnabled ? <Badge tone="success">Aktif</Badge> : <Badge tone="warning">Nonaktif (SCHEDULER_ENABLED=false)</Badge>}
            <span className="text-muted">Zona waktu {status.data.timezone}</span>
            {status.data.activeLocks.length > 0 && (
              <Badge tone="brand">
                <Lock className="size-3" /> Sedang berjalan: {status.data.activeLocks.join(', ')}
              </Badge>
            )}
          </Card>
          <div className="grid gap-4 lg:grid-cols-2">
            {(Object.keys(JOBS) as SchedulerJobName[]).map((job) => {
              const meta = JOBS[job]
              const last = status.data.lastRuns[job]
              const locked = status.data.activeLocks.includes(job)
              return (
                <Card key={job} className="flex flex-col">
                  <CardHeader
                    title={meta.title}
                    subtitle={`${job} · ${meta.cron}`}
                    action={
                      canRun && (
                        <Button size="sm" icon={<Play className="size-3.5" />} disabled={locked} onClick={() => setConfirm(job)}>
                          Jalankan manual
                        </Button>
                      )
                    }
                  />
                  <p className="px-5 text-xs text-muted">{meta.desc}</p>
                  {!last ? (
                    <EmptyState title="Belum ada eksekusi tercatat" message="Riwayat in-memory direset saat backend restart." />
                  ) : (
                    <dl className="grid grid-cols-2 gap-2 p-5 sm:grid-cols-3">
                      <Stat k="Tanggal bisnis" v={last.businessDateWib} />
                      <Stat k="Dieksekusi" v={formatDateTimeWIB(last.executedAt)} />
                      {last.jobName === 'DAILY_REMINDERS' ? (
                        <>
                          <Stat k="Mandat cocok" v={formatNumber(last.matchedMandates)} />
                          <Stat k="Notifikasi terkirim" v={formatNumber(last.notificationsSent)} />
                          <Stat k="Silent mode" v={formatNumber(last.skippedSilentMode)} />
                          <Stat k="Peringatan kenaikan" v={formatNumber(last.priceHikeWarnings)} />
                          <Stat k="Gagal" v={formatNumber(last.failures)} />
                        </>
                      ) : (
                        <>
                          <Stat k="Mandat eligible" v={formatNumber(last.eligibleMandates)} />
                          <Stat k="Sukses" v={formatNumber(last.succeeded)} />
                          <Stat k="Retry Queue" v={formatNumber(last.queuedForRetry)} />
                          <Stat k="Gagal" v={formatNumber(last.failed)} />
                          <Stat k="Volume" v={formatIDR(last.totalVolumeSettled, 0)} />
                          <Stat k="FBI" v={formatIDR(last.totalBniFeeCollected, 0)} />
                        </>
                      )}
                    </dl>
                  )}
                </Card>
              )
            })}
          </div>
        </>
      )}

      <Modal
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        icon={<Play />}
        title={`Jalankan ${confirm ? JOBS[confirm].title : ''}?`}
        subtitle="Aman diulang: idempotency key mencegah debet ganda untuk tanggal bisnis yang sama."
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirm(null)}>
              Batal
            </Button>
            <Button loading={runReminders.isPending || runDebits.isPending} onClick={run} icon={<Play className="size-4" />}>
              Jalankan
            </Button>
          </>
        }
      >
        <Field label="Tanggal bisnis (WIB)" tag="targetDate" hint="Kosongkan = hari ini WIB">
          {(id) => <Input id={id} type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} />}
        </Field>
      </Modal>
    </>
  )
}
