import { AlertTriangle, CheckCircle2, Inbox, Info, RotateCw, X, XCircle } from 'lucide-react'
import type { ReactNode } from 'react'
import { toApiError } from '../../lib/errors'
import { useUiStore } from '../../stores/useUiStore'
import { Button } from './Button'
import { cn } from './cn'

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-xl bg-track', className)} aria-hidden />
}

/** Loading placeholder for a whole page section. */
export function SkeletonBlock({ rows = 4 }: { rows?: number }) {
  return (
    <div className="flex flex-col gap-3 p-5" role="status" aria-label="Memuat data">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-10 w-full" />
      ))}
    </div>
  )
}

export function EmptyState({ title, message, action, icon }: { title: string; message?: string; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
      <div className="flex size-14 items-center justify-center rounded-full bg-teal-soft text-ink [&>svg]:size-6">{icon ?? <Inbox />}</div>
      <div>
        <p className="text-sm font-bold text-ink">{title}</p>
        {message && <p className="mt-1 max-w-sm text-xs text-muted">{message}</p>}
      </div>
      {action}
    </div>
  )
}

/** Error state: friendly message + backend requestId + "Coba Lagi". */
export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const e = toApiError(error)
  return (
    <div role="alert" className="flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
      <div className="flex size-14 items-center justify-center rounded-full bg-danger-soft text-danger">
        <AlertTriangle className="size-6" />
      </div>
      <div>
        <p className="text-sm font-bold text-ink">{e.status === 403 ? 'Akses ditolak untuk peran Anda' : 'Gagal memuat data'}</p>
        <p className="mt-1 max-w-md text-xs text-muted">{e.message}</p>
        <p className="mt-2 font-mono text-[11px] text-subtle">
          {e.code}
          {e.requestId && ` · ref ${e.requestId}`}
        </p>
      </div>
      {onRetry && (
        <Button variant="secondary" size="sm" icon={<RotateCw className="size-3.5" />} onClick={onRetry}>
          Coba Lagi
        </Button>
      )}
    </div>
  )
}

/** Renders loading / error / empty / success for one query in a single line at the call site. */
export function QueryState<T>({
  query,
  isEmpty,
  empty,
  loading,
  children,
}: {
  query: { isPending: boolean; isError: boolean; error: unknown; data: T | undefined; refetch: () => unknown }
  isEmpty?: (data: T) => boolean
  empty?: ReactNode
  loading?: ReactNode
  children: (data: T) => ReactNode
}) {
  if (query.isPending) return <>{loading ?? <SkeletonBlock />}</>
  if (query.isError || query.data === undefined) return <ErrorState error={query.error} onRetry={() => query.refetch()} />
  if (isEmpty?.(query.data)) return <>{empty ?? <EmptyState title="Belum ada data" />}</>
  return <>{children(query.data)}</>
}

const toastIcon = {
  success: <CheckCircle2 className="size-5 text-[#3ddc84]" />,
  error: <XCircle className="size-5 text-[#ff8a65]" />,
  info: <Info className="size-5 text-teal" />,
}

/** Global toast stack (Figma: dark toast, top-right). */
export function Toaster() {
  const { toasts, dismissToast } = useUiStore()
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-3 top-3 z-[60] flex flex-col items-end gap-2 sm:left-auto sm:right-6 sm:top-6">
      {toasts.map((t) => (
        <div key={t.id} className="pointer-events-auto flex w-full max-w-sm gap-3 rounded-2xl bg-ink p-4 text-white shadow-pop">
          <span className="shrink-0">{toastIcon[t.tone]}</span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold">{t.title}</p>
            {t.message && <p className="mt-0.5 text-xs text-white/75">{t.message}</p>}
            {t.requestId && <p className="mt-1 font-mono text-[10px] text-white/50">ref {t.requestId}</p>}
          </div>
          <button type="button" aria-label="Tutup notifikasi" onClick={() => dismissToast(t.id)} className="shrink-0 text-white/60 hover:text-white">
            <X className="size-4" />
          </button>
        </div>
      ))}
    </div>
  )
}

