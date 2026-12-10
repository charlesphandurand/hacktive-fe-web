import type { ReactNode } from 'react'
import { cn } from './cn'

export type Tone = 'success' | 'danger' | 'warning' | 'brand' | 'neutral' | 'info' | 'lime'

const tones: Record<Tone, string> = {
  success: 'bg-success-soft text-success',
  danger: 'bg-danger-soft text-danger',
  warning: 'bg-warning-soft text-warning',
  brand: 'bg-brand-soft text-brand-ink',
  neutral: 'bg-divider text-muted',
  info: 'bg-teal-soft text-ink-2',
  lime: 'bg-lime text-ink',
}

export function Badge({ tone = 'neutral', dot, children, className }: { tone?: Tone; dot?: boolean; children: ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-bold whitespace-nowrap', tones[tone], className)}>
      {dot && <span className="size-1.5 rounded-full bg-current" aria-hidden />}
      {children}
    </span>
  )
}

/** Semantic status colors for every status enum in the system. */
const STATUS: Record<string, { tone: Tone; label: string }> = {
  ACTIVE: { tone: 'success', label: 'Aktif' },
  PAUSED: { tone: 'warning', label: 'Dijeda' },
  TERMINATED: { tone: 'neutral', label: 'Berhenti' },
  MAINTENANCE: { tone: 'neutral', label: 'Maintenance' },
  INACTIVE: { tone: 'neutral', label: 'Nonaktif' },
  SUCCESS: { tone: 'success', label: 'Sukses' },
  FAILED: { tone: 'danger', label: 'Gagal' },
  RETRY_QUEUE: { tone: 'brand', label: 'Retry Queue' },
  PENDING: { tone: 'info', label: 'Pending' },
  DORMANT: { tone: 'warning', label: 'Dormant' },
  BLOCKED: { tone: 'danger', label: 'Diblokir' },
  SUSPENDED: { tone: 'danger', label: 'Ditangguhkan' },
}

export function StatusBadge({ status }: { status: string }) {
  const s = STATUS[status] ?? { tone: 'neutral' as Tone, label: status }
  return (
    <Badge tone={s.tone} dot>
      {s.label}
    </Badge>
  )
}
