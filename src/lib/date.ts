/** All display dates are WIB (Asia/Jakarta), matching the backend scheduler business date. */
export const WIB_TZ = 'Asia/Jakarta'

function fmt(opts: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat('id-ID', { timeZone: WIB_TZ, ...opts })
}

const dateTimeFmt = fmt({ day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
const dateFmt = fmt({ day: 'numeric', month: 'short', year: 'numeric' })
const longDateFmt = fmt({ weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
const timeFmt = fmt({ hour: '2-digit', minute: '2-digit' })
const monthFmt = fmt({ month: 'long', year: 'numeric' })
const isoDateFmt = new Intl.DateTimeFormat('en-CA', { timeZone: WIB_TZ, year: 'numeric', month: '2-digit', day: '2-digit' })

function toDate(value: string | Date | null | undefined): Date | null {
  if (!value) return null
  const d = value instanceof Date ? value : new Date(value)
  return Number.isNaN(d.getTime()) ? null : d
}

export function formatDateTimeWIB(value: string | Date | null | undefined): string {
  const d = toDate(value)
  return d ? `${dateTimeFmt.format(d)} WIB` : '—'
}

export function formatDateWIB(value: string | Date | null | undefined): string {
  const d = toDate(value)
  return d ? dateFmt.format(d) : '—'
}

export function formatLongDateWIB(value: string | Date = new Date()): string {
  const d = toDate(value)
  return d ? longDateFmt.format(d) : '—'
}

export function formatTimeWIB(value: string | Date | null | undefined): string {
  const d = toDate(value)
  return d ? timeFmt.format(d) : '—'
}

/** Time only when the instant is today (WIB), otherwise date + time: "05.21" / "9 Des 2026, 05.21". */
export function formatSinceWIB(value: string | Date): string {
  const d = toDate(value)
  if (!d) return '—'
  return isoDateFmt.format(d) === isoDateFmt.format(new Date()) ? timeFmt.format(d) : dateTimeFmt.format(d)
}

/** Compact relative label for recent instants ("baru saja", "3 menit lalu", "2 jam lalu"). */
export function formatAgoWIB(value: string | Date | null | undefined): string {
  const d = toDate(value)
  if (!d) return '—'
  const mins = Math.max(0, Math.floor((Date.now() - d.getTime()) / 60_000))
  if (mins < 1) return 'baru saja'
  if (mins < 60) return `${mins} menit lalu`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours} jam lalu`
  return formatSinceWIB(d)
}

/** "2026-12" -> "Desember 2026" */
export function formatMonthLabel(month: string): string {
  const d = toDate(`${month}-15T12:00:00+07:00`)
  return d ? monthFmt.format(d) : month
}

/** Today's business date in WIB as YYYY-MM-DD. */
export function todayWIB(now: Date = new Date()): string {
  return isoDateFmt.format(now)
}

const hmFmt = new Intl.DateTimeFormat('en-GB', { timeZone: WIB_TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })

/** Minutes since 00:00 WIB (05:15 -> 315), for comparing against cron schedules. */
export function minutesOfDayWIB(now: Date = new Date()): number {
  const [h, m] = hmFmt.format(now).split(':').map(Number)
  return h * 60 + m
}

/** Shift a YYYY-MM-DD calendar date by n days (pure calendar math, no TZ drift). */
export function shiftDate(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d + days))
  return dt.toISOString().slice(0, 10)
}

/** Shift a YYYY-MM month by n months. */
export function shiftMonth(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1 + n, 1))
  return dt.toISOString().slice(0, 7)
}
