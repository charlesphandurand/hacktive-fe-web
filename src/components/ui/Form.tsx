import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react'
import { useId } from 'react'
import { cn } from './cn'

const control =
  'w-full rounded-xl bg-white px-3.5 text-sm font-medium text-ink ring-[1.5px] ring-inset ring-line placeholder:text-subtle focus:outline-none focus:ring-teal aria-invalid:ring-brand disabled:bg-canvas'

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
  return <input className={cn(control, 'h-11', className)} {...rest} />
}

export function Textarea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(control, 'min-h-24 py-2.5', className)} {...rest} />
}

export interface Option<V extends string = string> {
  value: V
  label: string
}

export function Select<V extends string>({
  options,
  className,
  placeholder,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement> & { options: Option<V>[]; placeholder?: string }) {
  return (
    <select className={cn(control, 'h-10 cursor-pointer rounded-full pr-8 font-semibold', className)} {...rest}>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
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
