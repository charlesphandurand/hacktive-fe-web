import { formatDateTimeWIB, formatSinceWIB, formatTimeWIB, minutesOfDayWIB, todayWIB } from '../lib/date'
import { formatIDRCompact, formatNumber } from '../lib/money'
import type { AdminBiller } from '../types/database.types'
import type { SchedulerJobName, SchedulerStatus } from '../types/feature.types'

/** done = ran today (WIB) · running = BE lock held · late = past schedule, no run today · off = cron disabled · live = per-minute job. */
export type StepState = 'done' | 'running' | 'pending' | 'late' | 'off' | 'live'

export interface TimelineStep {
  key: string
  title: string
  state: StepState
  detail: string
}

export interface BatchTimeline {
  steps: TimelineStep[]
  /** Daily steps (reminder, debit, settlement) finished today. */
  done: number
  total: number
  running: boolean
}

const REMINDER_AT = 5 * 60
const DEBIT_AT = 5 * 60 + 15

/** Pure mapping of GET /admin/scheduler/status (+ scheduled-maintenance billers) to the "Pengiriman batch harian" steps. */
export function buildBatchTimeline(status: SchedulerStatus, maintenance: AdminBiller[], now: Date = new Date()): BatchTimeline {
  const today = todayWIB(now)
  const minute = minutesOfDayWIB(now)
  const reminders = status.lastRuns.DAILY_REMINDERS
  const debits = status.lastRuns.DAILY_AUTO_DEBIT

  const stateOf = (job: SchedulerJobName, ranToday: boolean, at: number): StepState => {
    if (status.activeLocks.includes(job)) return 'running'
    if (ranToday) return 'done'
    if (!status.cronEnabled) return 'off'
    return minute >= at ? 'late' : 'pending'
  }
  const waiting = (state: StepState, time: string, last?: string) => {
    if (state === 'off') return 'Cron mati: batch tidak berjalan otomatis'
    if (state === 'late') return `Belum ada run hari ini (jadwal ${time} WIB)`
    return last ? `Terakhir ${formatSinceWIB(last)} WIB · berikutnya ${time} WIB` : `Dijadwalkan ${time} WIB`
  }

  const remState = stateOf('DAILY_REMINDERS', reminders?.businessDateWib === today, REMINDER_AT)
  const debState = stateOf('DAILY_AUTO_DEBIT', debits?.businessDateWib === today, DEBIT_AT)

  const reminderDetail =
    remState === 'running'
      ? 'Sedang mengirim pengingat tagihan…'
      : remState === 'done' && reminders
        ? `${formatNumber(reminders.notificationsSent)} push terkirim · ${formatNumber(reminders.skippedSilentMode)} silent` +
          (reminders.failures ? ` · ${formatNumber(reminders.failures)} gagal` : '')
        : waiting(remState, '05.00', reminders?.executedAt)

  const debitDetail =
    debState === 'running'
      ? 'Sedang mendebit mandat jatuh tempo…'
      : debState === 'done' && debits
        ? `${formatNumber(debits.succeeded)}/${formatNumber(debits.eligibleMandates)} sukses · ${formatNumber(debits.queuedForRetry)} retry · ` +
          `${formatNumber(debits.failed)} gagal · selesai ${formatTimeWIB(debits.executedAt)} WIB`
        : waiting(debState, '05.15', debits?.executedAt)

  const settleState: StepState = debState === 'done' ? 'done' : debState === 'off' ? 'off' : 'pending'
  const settleDetail =
    settleState === 'done' && debits
      ? `${formatIDRCompact(debits.totalVolumeSettled)} ke biller · fee BNI ${formatIDRCompact(debits.totalBniFeeCollected)}`
      : debState === 'running'
        ? 'Menunggu batch autodebet selesai'
        : 'Setelah batch autodebet selesai'

  const scheduled = maintenance
    .filter((b) => b.status === 'MAINTENANCE' && b.reactivateAt)
    .sort((a, b) => Date.parse(a.reactivateAt!) - Date.parse(b.reactivateAt!))
  const reactState: StepState = status.cronEnabled ? 'live' : 'off'
  const reactDetail = !scheduled.length
    ? status.cronEnabled
      ? 'Aktif · tidak ada biller dengan jadwal aktif kembali'
      : 'Cron mati · tidak ada biller terjadwal'
    : status.cronEnabled
      ? `${formatNumber(scheduled.length)} biller terjadwal · berikutnya ${scheduled[0].displayName}, ${formatDateTimeWIB(scheduled[0].reactivateAt)}`
      : `Cron mati · ${formatNumber(scheduled.length)} biller terjadwal tidak akan aktif otomatis`

  const steps: TimelineStep[] = [
    { key: 'reminders', title: '05:00 · Scheduler notifikasi', state: remState, detail: reminderDetail },
    { key: 'debits', title: '05:15 · Batch autodebet', state: debState, detail: debitDetail },
    { key: 'settlement', title: 'Rekonsiliasi & settlement', state: settleState, detail: settleDetail },
    { key: 'reactivate', title: 'Tiap menit · Aktif kembali terjadwal', state: reactState, detail: reactDetail },
  ]
  return {
    steps,
    done: steps.slice(0, 3).filter((s) => s.state === 'done').length,
    total: 3,
    running: status.activeLocks.length > 0,
  }
}
