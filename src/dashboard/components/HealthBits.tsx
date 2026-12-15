import { Badge, type Tone } from '../../components/atoms/Badge'
import { cn } from '../../components/atoms/cn'
import { formatTimeWIB } from '../../lib/date'
import { formatNumber } from '../../lib/money'
import type { BillerHealthLevel, Settlement } from '../dashboard.types'
import { recoverySummary, type RecoveryFields } from '../health'

const SETTLEMENT: Record<Settlement, { tone: Tone; label: string; hint: string }> = {
  NORMAL: { tone: 'success', label: 'Normal', hint: 'Settlement berjalan T+0' },
  TERTUNDA: { tone: 'brand', label: 'Tertunda', hint: 'Endpoint bermasalah atau masih ada antrean Retry Queue' },
  DITUNDA: { tone: 'neutral', label: 'Ditunda', hint: 'Biller tidak aktif, penagihan ditahan' },
}

export function SettlementPill({ value }: { value: Settlement }) {
  const s = SETTLEMENT[value]
  return (
    <span title={s.hint}>
      <Badge tone={s.tone}>{s.label}</Badge>
    </span>
  )
}

const HEALTH: Record<BillerHealthLevel, { tone: Tone; label: string }> = {
  NORMAL: { tone: 'success', label: 'Normal' },
  WASPADA: { tone: 'warning', label: 'Waspada' },
  DEGRADED: { tone: 'brand', label: 'Degraded' },
  MAINTENANCE: { tone: 'neutral', label: 'Maintenance' },
  INACTIVE: { tone: 'neutral', label: 'Nonaktif' },
}

export function HealthBadge({ value }: { value: BillerHealthLevel }) {
  return (
    <Badge tone={HEALTH[value].tone} dot>
      {HEALTH[value].label}
    </Badge>
  )
}

export function RecoveryBadge({ biller }: { biller: RecoveryFields }) {
  const text = recoverySummary(biller)
  if (!text) return null
  return (
    <span title={biller.lastSuccessAt ? `Terakhir sukses ${formatTimeWIB(biller.lastSuccessAt)} WIB` : undefined}>
      <Badge tone="success" dot>
        {text}
      </Badge>
    </span>
  )
}

/** p95 latency; orange above the 400 ms threshold, em dash when the biller is not live. */
export function LatencyText({ ms, threshold = 400 }: { ms: number | null; threshold?: number }) {
  if (ms === null) return <span className="text-subtle">—</span>
  return <span className={cn('tabular-nums', ms > threshold && 'text-brand-ink')}>{formatNumber(ms)} ms</span>
}
