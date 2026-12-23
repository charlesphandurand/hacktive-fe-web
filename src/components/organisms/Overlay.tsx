import { X } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'
import { cn } from '../atoms/cn'

function useEscape(open: boolean, onClose: () => void) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    const ac = new AbortController() // one abort() detaches every listener registered with its signal
    document.addEventListener('keydown', onKey, { signal: ac.signal })
    document.body.style.overflow = 'hidden'
    return () => {
      ac.abort()
      document.body.style.overflow = ''
    }
  }, [open, onClose])
}

interface OverlayProps {
  open: boolean
  onClose: () => void
  title: string
  subtitle?: ReactNode
  icon?: ReactNode
  footer?: ReactNode
  children: ReactNode
}

function Header({ title, subtitle, icon, onClose }: Pick<OverlayProps, 'title' | 'subtitle' | 'icon' | 'onClose'>) {
  return (
    <div className="flex items-start gap-3 border-b border-divider px-5 py-4">
      {icon && <div className="flex size-10 shrink-0 items-center justify-center rounded-tile bg-brand-soft text-brand-ink [&>svg]:size-5">{icon}</div>}
      <div className="min-w-0 flex-1">
        <h2 className="text-lg font-extrabold text-ink">{title}</h2>
        {subtitle && <div className="text-xs font-medium text-muted">{subtitle}</div>}
      </div>
      <button type="button" aria-label="Tutup" onClick={onClose} className="flex size-9 shrink-0 items-center justify-center rounded-full bg-divider hover:bg-track">
        <X className="size-4" />
      </button>
    </div>
  )
}

/** Centered dialog; becomes a bottom sheet on mobile. */
export function Modal({ open, onClose, title, subtitle, icon, footer, children, size = 'md' }: OverlayProps & { size?: 'md' | 'lg' }) {
  useEscape(open, onClose)
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 sm:items-center sm:p-6" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className={cn('flex max-h-[92vh] w-full flex-col rounded-t-3xl bg-white shadow-pop sm:rounded-3xl', size === 'lg' ? 'sm:max-w-2xl' : 'sm:max-w-lg')}>
        <Header title={title} subtitle={subtitle} icon={icon} onClose={onClose} />
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex flex-wrap items-center justify-end gap-2 border-t border-divider px-5 py-3">{footer}</div>}
      </div>
    </div>
  )
}

/** Right-side drawer (Figma w05 retry inspect drawer); full-screen on mobile. */
export function Drawer({ open, onClose, title, subtitle, icon, footer, children }: OverlayProps) {
  useEscape(open, onClose)
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-ink/50" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside role="dialog" aria-modal="true" aria-label={title} className="flex h-full w-full flex-col bg-white shadow-pop sm:max-w-xl">
        <Header title={title} subtitle={subtitle} icon={icon} onClose={onClose} />
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex flex-wrap items-center justify-end gap-2 border-t border-divider px-5 py-3">{footer}</div>}
      </aside>
    </div>
  )
}
