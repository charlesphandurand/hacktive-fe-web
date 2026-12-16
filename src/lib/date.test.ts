import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  formatAgoWIB,
  formatDateTimeWIB,
  formatDateWIB,
  formatLongDateWIB,
  formatMonthLabel,
  formatSinceWIB,
  formatTimeWIB,
  shiftDate,
  shiftMonth,
  todayWIB,
} from './date'

// 03:30 UTC = 10:30 WIB (UTC+7).
const INSTANT = '2026-12-16T03:30:00Z'

describe('date', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('formatDateTimeWIB menampilkan tanggal + jam WIB dengan sufiks', () => {
    // Arrange
    const value = INSTANT

    // Act
    const result = formatDateTimeWIB(value)

    // Assert
    expect(result).toBe('16 Des 2026, 10.30 WIB')
  })

  it('format tanggal, tanggal panjang, dan jam dalam WIB', () => {
    // Arrange
    const value = new Date(INSTANT)

    // Act
    const results = [formatDateWIB(value), formatLongDateWIB(value), formatTimeWIB(value)]

    // Assert
    expect(results).toEqual(['16 Des 2026', 'Rab, 16 Des 2026', '10.30'])
  })

  it('nilai kosong atau tidak valid menjadi "—"', () => {
    // Arrange
    const values = [null, undefined, '', 'bukan-tanggal']

    // Act
    const results = values.map((v) => formatDateTimeWIB(v))

    // Assert
    expect(results).toEqual(['—', '—', '—', '—'])
  })

  it('pergantian hari mengikuti WIB, bukan UTC', () => {
    // Arrange
    const lateUtc = '2026-12-16T18:00:00Z' // 01:00 WIB tanggal 17

    // Act
    const result = formatDateWIB(lateUtc)

    // Assert
    expect(result).toBe('17 Des 2026')
  })

  it('todayWIB mengembalikan YYYY-MM-DD hari bisnis WIB', () => {
    // Arrange
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-16T18:00:00Z'))

    // Act
    const result = todayWIB()

    // Assert
    expect(result).toBe('2026-12-17')
  })

  it('formatSinceWIB: jam saja untuk hari ini, tanggal + jam untuk hari lain', () => {
    // Arrange
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-16T05:00:00Z'))

    // Act
    const today = formatSinceWIB(INSTANT)
    const yesterday = formatSinceWIB('2026-12-15T03:30:00Z')

    // Assert
    expect(today).toBe('10.30')
    expect(yesterday).toBe('15 Des 2026, 10.30')
  })

  it('formatAgoWIB memberi label relatif', () => {
    // Arrange
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-16T05:00:00Z'))

    // Act
    const results = [
      formatAgoWIB('2026-12-16T04:59:30Z'),
      formatAgoWIB('2026-12-16T04:57:00Z'),
      formatAgoWIB('2026-12-16T03:00:00Z'),
      formatAgoWIB('2026-12-14T03:30:00Z'),
      formatAgoWIB(null),
    ]

    // Assert
    expect(results).toEqual(['baru saja', '3 menit lalu', '2 jam lalu', '14 Des 2026, 10.30', '—'])
  })

  it('formatMonthLabel mengubah YYYY-MM menjadi nama bulan', () => {
    // Arrange
    const month = '2026-12'

    // Act
    const result = formatMonthLabel(month)

    // Assert
    expect(result).toBe('Desember 2026')
  })

  it('shiftDate melintasi bulan, tahun, dan tahun kabisat', () => {
    // Arrange
    const cases: [string, number][] = [
      ['2026-12-31', 1],
      ['2026-03-01', -1],
      ['2028-02-28', 1],
    ]

    // Act
    const results = cases.map(([d, n]) => shiftDate(d, n))

    // Assert
    expect(results).toEqual(['2027-01-01', '2026-02-28', '2028-02-29'])
  })

  it('shiftMonth melintasi batas tahun', () => {
    // Arrange
    const month = '2026-12'

    // Act
    const results = [shiftMonth(month, 1), shiftMonth('2026-01', -1)]

    // Assert
    expect(results).toEqual(['2027-01', '2025-12'])
  })
})
