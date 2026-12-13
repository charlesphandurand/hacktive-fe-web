import { MoreHorizontal } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { cn } from '../atoms/cn'

export interface MenuItem {
  label: string
  icon?: ReactNode
  onSelect: () => void
  danger?: boolean
}

/**
 * Kebab row menu (Figma "span.kebab"). Fixed-positioned so table overflow cannot clip it;
 * follows its button on scroll/resize. Escape or click outside closes it.
 */
/** `trigger` replaces the kebab icon with a labelled secondary pill (e.g. "Ekspor"). */
export function RowMenu({ label, items, trigger, disabled }: { label: string; items: MenuItem[]; trigger?: ReactNode; disabled?: boolean }) {
  const [pos, setPos] = useState<{ top: number; right: number } | null>(null)
  const ref = useRef<HTMLDivElement>(null)
  const btnRef = useRef<HTMLButtonElement>(null)
  const open = pos !== null
  const place = () => {
    const r = btnRef.current?.getBoundingClientRect()
    if (r) setPos({ top: r.bottom + 6, right: window.innerWidth - r.right })
  }
  const close = () => setPos(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setPos(null)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setPos(null)
    const onMove = () => place()
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    window.addEventListener('scroll', onMove, true)
    window.addEventListener('resize', onMove)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', onMove, true)
      window.removeEventListener('resize', onMove)
    }
  }, [open])

  const toggle = () => (open ? close() : place())

  if (items.length === 0) return null
  return (
    <div ref={ref} className="relative inline-block">
      <button
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        ref={btnRef}
        onClick={toggle}
        disabled={disabled}
        className={cn(
          trigger
            ? 'inline-flex h-10 items-center gap-2 rounded-full bg-white px-[18px] text-sm font-bold whitespace-nowrap ring-[1.5px] ring-line ring-inset hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-50 [&>svg]:size-4'
            : 'flex h-8 w-[30px] items-center justify-center rounded-[9px] ring-1 ring-inset ring-divider hover:bg-divider',
          open && 'bg-divider',
        )}
      >
        {trigger ?? <MoreHorizontal className="size-4" />}
      </button>
      {open && (
        <ul role="menu" style={pos} className="fixed z-40 w-max min-w-44 rounded-xl bg-white p-1.5 text-left shadow-pop ring-1 ring-line">
          {items.map((it) => (
            <li key={it.label} role="none">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  close()
                  it.onSelect()
                }}
                className={cn('flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-semibold hover:bg-divider [&>svg]:size-4', it.danger ? 'text-brand-ink' : 'text-ink')}
              >
                {it.icon}
                {it.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
