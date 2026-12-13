import { Badge, type Tone } from '../../components/atoms/Badge'
import { cn } from '../../components/atoms/cn'
import { formatNumber } from '../../lib/money'
import type { BillerHealthLevel, Settlement } from '../dashboard.types'

const SETTLEMENT: Record<Settlement, { tone: Tone; label: string; hint: string }> = {
  NORMAL: { tone: 'success', label: 'Normal', hint: 'Settlement berjalan T+0' },
  TERTUNDA: { tone: 'brand', label: 'Tertunda', hint: 'Banyak transaksi gagal/timeout hari ini' },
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

/** p95 latency; orange above the 400 ms threshold, em dash when the biller is not live. */
export function LatencyText({ ms, threshold = 400 }: { ms: number | null; threshold?: number }) {
  if (ms === null) return <span className="text-subtle">—</span>
  return <span className={cn('tabular-nums', ms > threshold && 'text-brand-ink')}>{formatNumber(ms)} ms</span>
}
