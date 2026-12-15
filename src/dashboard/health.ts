import { formatAgoWIB } from '../lib/date'
import { formatNumber } from '../lib/money'
import type { BillerHealth } from './dashboard.types'

export type RecoveryFields = Pick<BillerHealth, 'isRecovering' | 'consecutiveSuccesses' | 'lastSuccessAt'>

/** Human-readable recovery indicator when a biller had earlier partner errors today and is succeeding again. */
export function recoverySummary(b: RecoveryFields): string | null {
  if (!b.isRecovering) return null
  const streak = `${formatNumber(b.consecutiveSuccesses)} sukses beruntun`
  return b.lastSuccessAt ? `Terakhir sukses ${formatAgoWIB(b.lastSuccessAt)} (${streak})` : `Mulai pulih (${streak})`
}
