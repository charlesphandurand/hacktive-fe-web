import type { HTMLAttributes, ReactNode } from 'react'
import { cn } from '../atoms/cn'

export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('rounded-card bg-surface shadow-card', className)} {...rest} />
}

export function CardHeader({ title, subtitle, action }: { title: string; subtitle?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-4 pb-3">
      <div className="min-w-0 flex-1 basis-32">
        <h2 className="text-base font-bold text-ink">{title}</h2>
        {subtitle && <p className="text-xs font-medium text-muted">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  )
}

const tileColors = {
  teal: 'bg-teal',
  lime: 'bg-lime',
  blue: 'bg-blue',
  yellow: 'bg-yellow',
  brand: 'bg-brand text-white',
  purple: 'bg-purple',
} as const

/** KPI card (Figma w01: label / big value / footnote + colored icon tile). */
export function KpiCard({
  label,
  value,
  foot,
  footTone,
  icon,
  color = 'teal',
}: {
  label: string
  value: ReactNode
  foot?: ReactNode
  footTone?: 'success' | 'danger'
  icon: ReactNode
  color?: keyof typeof tileColors
}) {
  return (
    <Card className="relative flex min-h-[108px] min-w-0 items-start gap-3 p-3.5 sm:p-4">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="pr-9 text-[11px] font-semibold text-muted sm:pr-0 sm:text-xs">{label}</p>
        <p className="truncate text-[22px] leading-7 font-extrabold tracking-[-0.5px] text-ink sm:text-[28px] sm:leading-[34px]">{value}</p>
        {foot && (
          <p className={cn('line-clamp-2 text-[11px] font-semibold sm:truncate sm:text-xs', footTone === 'success' ? 'text-success' : footTone === 'danger' ? 'text-brand-ink' : 'text-muted')}>
            {foot}
          </p>
        )}
      </div>
      <div className={cn('absolute top-3 right-3 flex size-8 shrink-0 items-center justify-center rounded-tile sm:static sm:size-10 [&>svg]:size-4 sm:[&>svg]:size-5', tileColors[color])}>{icon}</div>
    </Card>
  )
}
