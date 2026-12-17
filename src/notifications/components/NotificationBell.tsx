import { Bell, CheckCheck } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { formatSinceWIB } from '../../lib/date'
import { useAdminInbox, useMarkAllRead, useMarkRead } from '../notifications.queries'
import { Skeleton } from '../../components/molecules/Feedback'
import { cn } from '../../components/atoms/cn'

/** Navbar bell with a dropdown of the newest admin notifications. */
export function NotificationBell() {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const inbox = useAdminInbox()
  const markRead = useMarkRead()
  const markAll = useMarkAllRead()
  const unread = inbox.data?.unreadCount ?? 0

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    const ac = new AbortController() // one abort() detaches every listener registered with its signal
    document.addEventListener('mousedown', onDown, { signal: ac.signal })
    document.addEventListener('keydown', onKey, { signal: ac.signal })
    return () => ac.abort()
  }, [open])

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label={`Notifikasi, ${unread} belum dibaca`}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((o) => !o)}
        className={cn('relative flex size-10 items-center justify-center rounded-full bg-divider hover:bg-track', open && 'bg-track')}
      >
        <Bell className="size-5" />
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-brand px-1 text-[10px] font-extrabold text-white">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>
      {open && (
        <div role="dialog" aria-label="Notifikasi" className="fixed inset-x-3 top-[68px] z-40 rounded-2xl bg-white shadow-pop ring-1 ring-line sm:absolute sm:inset-x-auto sm:top-12 sm:right-0 sm:w-96">
          <div className="flex items-center justify-between gap-3 border-b border-divider px-4 py-3">
            <p className="text-sm font-extrabold">
              Notifikasi {unread > 0 && <span className="font-semibold text-muted">· {unread} baru</span>}
            </p>
            {unread > 0 && (
              <button type="button" disabled={markAll.isPending} onClick={() => markAll.mutate()} className="flex items-center gap-1 text-xs font-bold text-brand-ink hover:underline disabled:opacity-50">
                <CheckCheck className="size-3.5" /> Tandai semua dibaca
              </button>
            )}
          </div>
          <ul className="max-h-[60vh] overflow-y-auto p-1.5">
            {inbox.isPending && <Skeleton className="m-2 h-12" />}
            {inbox.isError && <li className="px-3 py-4 text-xs font-semibold text-muted">Notifikasi tidak dapat dimuat.</li>}
            {inbox.data?.items.length === 0 && <li className="px-3 py-6 text-center text-xs font-semibold text-muted">Belum ada notifikasi.</li>}
            {inbox.data?.items.map((n) => (
              <li key={n.notificationId}>
                <button
                  type="button"
                  onClick={() => !n.isRead && markRead.mutate(n.notificationId)}
                  className={cn('flex w-full gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-divider', !n.isRead && 'bg-brand-soft/40')}
                >
                  <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', n.isRead ? 'bg-transparent' : 'bg-brand')} aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-bold">{n.title}</span>
                    <span className="line-clamp-2 block text-xs font-medium text-muted">{n.body}</span>
                    <span className="block pt-0.5 text-[11px] font-semibold text-subtle">{formatSinceWIB(n.createdAt)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
