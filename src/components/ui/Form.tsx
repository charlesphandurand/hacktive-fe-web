import { Check, ChevronDown, Search } from 'lucide-react'
import type { InputHTMLAttributes, KeyboardEvent, ReactNode, TextareaHTMLAttributes } from 'react'
import { useEffect, useId, useRef, useState } from 'react'
import { cn } from './cn'

// No width/radius here: cn() does not dedupe Tailwind classes, so callers' overrides must not conflict.
const control =
  'bg-white px-3.5 text-sm font-medium text-ink ring-[1.5px] ring-inset ring-line placeholder:text-subtle focus:outline-none focus:ring-teal aria-invalid:ring-brand disabled:bg-canvas'

interface FieldProps {
  label: string
  hint?: ReactNode
  error?: string
  required?: boolean
  tag?: string
  children: (id: string) => ReactNode
}

/** Label + control + hint/error, wired for a11y. `tag` shows the DB column (Figma style). */
export function Field({ label, hint, error, required, tag, children }: FieldProps) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="flex items-center gap-2 text-xs font-bold text-ink">
        <span>
          {label}
          {required && <span className="text-brand"> *</span>}
        </span>
        {tag && <code className="rounded bg-divider px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted">{tag}</code>}
      </label>
      {children(id)}
      {error ? (
        <p role="alert" className="text-xs font-semibold text-brand-ink">
          {error}
        </p>
      ) : (
        hint && <p className="text-xs text-muted">{hint}</p>
      )}
    </div>
  )
}

export function Input({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(control, 'h-11 w-full rounded-xl', className)} {...rest} />
}

export function Textarea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(control, 'min-h-24 w-full rounded-xl py-2.5', className)} {...rest} />
}

export interface Option<V extends string = string> {
  value: V
  label: string
}

interface SelectProps<V extends string> {
  value: V | ''
  onChange: (value: V | '') => void
  options: Option<V>[]
  /** Adds a first option with value '' (e.g. "Semua kategori"). */
  placeholder?: string
  id?: string
  'aria-label'?: string
  invalid?: boolean
  /** md = toolbar filter (40px), lg = form field (44px). */
  size?: 'md' | 'lg'
  /** Wrapper width; defaults to full width. */
  className?: string
}

/**
 * Custom listbox dropdown (Figma "div.select"): native <select> menus cannot be styled.
 * Keyboard: Arrow keys move, Enter/Space choose, Escape/Tab close. Click outside closes.
 */
export function Select<V extends string>({ value, onChange, options, placeholder, id, invalid, size = 'md', className, ...aria }: SelectProps<V>) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const rootRef = useRef<HTMLDivElement>(null)
  const listId = useId()
  const all: Option<V | ''>[] = placeholder !== undefined ? [{ value: '', label: placeholder }, ...options] : options
  const selectedIndex = all.findIndex((o) => o.value === value)
  const selected = all[selectedIndex]

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  const openList = () => {
    setActive(Math.max(0, selectedIndex))
    setOpen(true)
  }
  const choose = (o: Option<V | ''>) => {
    onChange(o.value)
    setOpen(false)
  }
  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (!open) return openList()
      const step = e.key === 'ArrowDown' ? 1 : -1
      setActive((i) => (i + step + all.length) % all.length)
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      if (open) choose(all[active])
      else openList()
    } else if (e.key === 'Escape' || e.key === 'Tab') {
      setOpen(false)
    }
  }

  return (
    <div ref={rootRef} className={cn('relative', className ?? 'w-full')}>
      <button
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        aria-invalid={invalid || undefined}
        aria-label={aria['aria-label']}
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={onKeyDown}
        className={cn(control, 'flex w-full cursor-pointer items-center gap-2.5 rounded-xl text-left text-[13px] font-semibold', size === 'lg' ? 'h-11' : 'h-10', open && 'ring-teal')}
      >
        <span className="min-w-0 flex-1 truncate">{selected?.label ?? 'Pilih'}</span>
        <ChevronDown className={cn('size-4 shrink-0 text-ink-2 transition-transform', open && 'rotate-180')} aria-hidden />
      </button>
      {open && (
        <ul id={listId} role="listbox" className="absolute top-full left-0 z-40 mt-1.5 max-h-72 w-max min-w-full max-w-xs overflow-y-auto rounded-xl bg-white p-1.5 shadow-pop ring-1 ring-line">
          {all.map((o, i) => (
            <li
              key={o.value || '__empty'}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={o.value === value}
              onMouseEnter={() => setActive(i)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(o)}
              className={cn('flex cursor-pointer items-center justify-between gap-4 rounded-lg px-3 py-2 text-[13px]', i === active && 'bg-divider', o.value === value ? 'font-bold text-ink' : 'font-semibold text-ink-2')}
            >
              <span className="truncate">{o.label}</span>
              {o.value === value && <Check className="size-4 shrink-0 text-ink" aria-hidden />}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** Pill segmented control (Figma: "Hari ini / 7 Hari / 30 Hari"). */
export function Segmented<V extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: Option<V>[]
  value: V
  onChange: (v: V) => void
  label: string
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex max-w-full gap-0.5 overflow-x-auto rounded-full bg-white p-1 ring-[1.5px] ring-inset ring-line">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            'h-8 shrink-0 rounded-full px-4 text-[13px] whitespace-nowrap',
            o.value === value ? 'bg-lime font-bold text-ink' : 'font-semibold text-ink-2 hover:bg-divider',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn('relative h-7 w-12 shrink-0 rounded-full transition disabled:opacity-50', checked ? 'bg-teal' : 'bg-track')}
    >
      <span className={cn('absolute top-1 size-5 rounded-full bg-white shadow transition-all', checked ? 'left-6' : 'left-1')} />
    </button>
  )
}

/** Search box that reports the trimmed value 300ms after the user stops typing. */
export function SearchInput({ onSearch, placeholder, label = 'Cari', className }: { onSearch: (q: string) => void; placeholder?: string; label?: string; className?: string }) {
  const [q, setQ] = useState('')
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    const t = setTimeout(() => onSearch(q.trim()), 300)
    return () => clearTimeout(t)
    // onSearch identity is owned by the caller; only fire on input change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q])
  return (
    <label className={cn('relative block', className ?? 'w-full sm:w-56')}>
      <span className="sr-only">{label}</span>
      <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-subtle" aria-hidden />
      <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} className={cn(control, 'h-10 w-full rounded-xl pl-10 text-[13px]')} />
    </label>
  )
}
