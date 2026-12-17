import { describe, expect, it } from 'vitest'
import type { AdminBiller } from '../types/database.types'
import type { DebitBatchSummary, ReminderBatchSummary, SchedulerStatus } from '../types/feature.types'
import { buildBatchTimeline } from './timeline'

const at = (wib: string) => new Date(`${wib}+07:00`)

const reminders = (date: string): ReminderBatchSummary => ({
  jobName: 'DAILY_REMINDERS',
  businessDateWib: date,
  matchedMandates: 12,
  notificationsSent: 10,
  skippedSilentMode: 2,
  priceHikeWarnings: 0,
  failures: 0,
  executedAt: `${date}T05:00:30+07:00`,
})

const debits = (date: string): DebitBatchSummary => ({
  jobName: 'DAILY_AUTO_DEBIT',
  businessDateWib: date,
  eligibleMandates: 20,
  succeeded: 17,
  failed: 1,
  queuedForRetry: 2,
  skippedAlreadySettled: 0,
  totalVolumeSettled: '1500000.00',
  totalBniFeeCollected: '25000.00',
  executedAt: `${date}T05:16:00+07:00`,
})

const status = (over: Partial<SchedulerStatus> = {}): SchedulerStatus => ({
  cronEnabled: true,
  timezone: 'Asia/Jakarta',
  activeLocks: [],
  lastRuns: { DAILY_REMINDERS: null, DAILY_AUTO_DEBIT: null },
  ...over,
})

const states = (s: SchedulerStatus, now: Date, billers: AdminBiller[] = []) => buildBatchTimeline(s, billers, now).steps.map((x) => x.state)

describe('buildBatchTimeline', () => {
  it('sebelum 05:00 WIB tanpa run hari ini: semua menunggu, progres 0', () => {
    // Arrange
    const s = status({ lastRuns: { DAILY_REMINDERS: reminders('2026-12-16'), DAILY_AUTO_DEBIT: debits('2026-12-16') } })

    // Act
    const t = buildBatchTimeline(s, [], at('2026-12-17T04:30:00'))

    // Assert
    expect(t.steps.map((x) => x.state)).toEqual(['pending', 'pending', 'pending', 'live'])
    expect(t.done).toBe(0)
    expect(t.steps[0].detail).toContain('berikutnya 05.00 WIB')
  })

  it('run kemarin tidak dihitung selesai; lewat jadwal jadi terlambat', () => {
    // Arrange
    const s = status({ lastRuns: { DAILY_REMINDERS: reminders('2026-12-16'), DAILY_AUTO_DEBIT: null } })

    // Act
    const result = states(s, at('2026-12-17T06:00:00'))

    // Assert
    expect(result).toEqual(['late', 'late', 'pending', 'live'])
  })

  it('job memegang lock: berjalan, settlement menunggu', () => {
    // Arrange
    const s = status({ activeLocks: ['DAILY_AUTO_DEBIT'], lastRuns: { DAILY_REMINDERS: reminders('2026-12-17'), DAILY_AUTO_DEBIT: null } })

    // Act
    const t = buildBatchTimeline(s, [], at('2026-12-17T05:15:30'))

    // Assert
    expect(t.steps.map((x) => x.state)).toEqual(['done', 'running', 'pending', 'live'])
    expect(t.running).toBe(true)
    expect(t.done).toBe(1)
  })

  it('semua run hari ini selesai: progres 3/3 dan ringkasan debit', () => {
    // Arrange
    const s = status({ lastRuns: { DAILY_REMINDERS: reminders('2026-12-17'), DAILY_AUTO_DEBIT: debits('2026-12-17') } })

    // Act
    const t = buildBatchTimeline(s, [], at('2026-12-17T09:00:00'))

    // Assert
    expect(t.done).toBe(3)
    expect(t.steps[1].detail).toContain('17/20 sukses')
    expect(t.steps[1].detail).toContain('2 retry')
  })

  it('cron mati: tahap harian off dan biller terjadwal tidak aktif otomatis', () => {
    // Arrange
    const s = status({ cronEnabled: false })
    const biller = { displayName: 'PLN', status: 'MAINTENANCE', reactivateAt: '2026-12-17T10:00:00+07:00' } as AdminBiller

    // Act
    const t = buildBatchTimeline(s, [biller], at('2026-12-17T08:00:00'))

    // Assert
    expect(t.steps.map((x) => x.state)).toEqual(['off', 'off', 'off', 'off'])
    expect(t.steps[3].detail).toContain('1 biller terjadwal tidak akan aktif otomatis')
  })

  it('cron aktif: menampilkan biller terjadwal terdekat', () => {
    // Arrange
    const later = { displayName: 'Netflix', status: 'MAINTENANCE', reactivateAt: '2026-12-18T10:00:00+07:00' } as AdminBiller
    const sooner = { displayName: 'PLN', status: 'MAINTENANCE', reactivateAt: '2026-12-17T10:00:00+07:00' } as AdminBiller

    // Act
    const t = buildBatchTimeline(status(), [later, sooner], at('2026-12-17T08:00:00'))

    // Assert
    expect(t.steps[3].detail).toContain('2 biller terjadwal · berikutnya PLN')
  })
})
