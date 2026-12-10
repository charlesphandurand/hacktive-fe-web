import { toastSuccess } from '../../stores/useUiStore'
import { BellOff, CheckCheck, Send } from 'lucide-react'
import { useState } from 'react'
import { PageHeader } from '../../components/layout/AppShell'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Pagination } from '../../components/ui/DataTable'
import { EmptyState, ErrorState, SkeletonBlock } from '../../components/ui/Feedback'
import { Segmented, Select } from '../../components/ui/Form'
import { cn } from '../../components/ui/cn'
import { can, NOTIFICATION_CATEGORIES } from '../../lib/constants'
import { formatDateTimeWIB } from '../../lib/date'
import { useAuthStore } from '../../stores/useAuthStore'
import type { NotificationCategory } from '../../types/database.types'
import type { InboxScope } from '../notifications.api'
import { useMarkAllRead, useMarkRead, useNotifications } from '../notifications.queries'
import { SendNotificationModal } from '../components/SendNotificationModal'
import { PreferencesCard } from '../components/PreferencesCard'

const CATEGORY_TONE: Record<NotificationCategory, 'brand' | 'info' | 'danger' | 'warning' | 'neutral' | 'lime'> = {
  SUBSCRIPTION: 'info',
  TRANSACTION: 'brand',
  SECURITY: 'danger',
  OPERATIONS: 'warning',
  SYSTEM: 'neutral',
  PROMO: 'lime',
}

export default function NotificationsPage({ scope }: { scope: InboxScope }) {
  const role = useAuthStore((s) => s.admin?.role)
  const [page, setPage] = useState(1)
  const [category, setCategory] = useState<NotificationCategory | ''>('')
  const [readFilter, setReadFilter] = useState<'all' | 'false'>('all')
  const [sendOpen, setSendOpen] = useState(false)
  const query = useNotifications(scope, { page, limit: 20, category: category || undefined, isRead: readFilter === 'all' ? undefined : 'false' })
  const markRead = useMarkRead(scope)
  const markAll = useMarkAllRead(scope)
  const data = query.data

  return (
    <>
      <PageHeader
        title={scope === 'admin' ? 'Inbox Notifikasi Operasional' : 'Notifikasi'}
        subtitle={data ? `${data.unreadCount} belum dibaca` : 'Memuat…'}
        actions={
          <>
            <Button
              variant="secondary"
              icon={<CheckCheck className="size-4" />}
              disabled={!data?.unreadCount}
              loading={markAll.isPending}
              onClick={() => markAll.mutate(category || undefined, { onSuccess: (r) => toastSuccess('Ditandai dibaca', `${r.updatedCount} notifikasi`) })}
            >
              Tandai semua dibaca
            </Button>
            {scope === 'admin' && can(role, 'notifications:send') && (
              <Button icon={<Send className="size-4" />} onClick={() => setSendOpen(true)}>
                Kirim notifikasi
              </Button>
            )}
          </>
        }
      />

      {scope === 'customer' && <PreferencesCard />}

      <div className="flex flex-wrap items-center gap-3">
        <Segmented
          label="Filter dibaca"
          value={readFilter}
          onChange={(v) => {
            setReadFilter(v)
            setPage(1)
          }}
          options={[
            { value: 'all', label: 'Semua' },
            { value: 'false', label: 'Belum dibaca' },
          ]}
        />
        <Select
          aria-label="Filter kategori"
          value={category}
          onChange={(e) => {
            setCategory(e.target.value as NotificationCategory | '')
            setPage(1)
          }}
          placeholder="Semua kategori"
          options={NOTIFICATION_CATEGORIES.map((c) => ({ value: c, label: c }))}
          className="w-auto"
        />
      </div>

      <Card className="overflow-hidden">
        {query.isPending ? (
          <SkeletonBlock rows={6} />
        ) : query.isError ? (
          <ErrorState error={query.error} onRetry={() => query.refetch()} />
        ) : data!.items.length === 0 ? (
          <EmptyState icon={<BellOff />} title="Tidak ada notifikasi" message="Notifikasi baru akan muncul di sini." />
        ) : (
          <>
            <ul className="divide-y divide-divider">
              {data!.items.map((n) => (
                <li key={n.notificationId} className={cn('flex flex-col gap-2 p-4 sm:flex-row sm:items-start sm:gap-4', !n.isRead && 'bg-teal-soft/50')}>
                  <span className={cn('mt-1.5 hidden size-2 shrink-0 rounded-full sm:block', n.isRead ? 'bg-transparent' : 'bg-brand')} aria-hidden />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={CATEGORY_TONE[n.category]}>{n.category}</Badge>
                      <span className="font-mono text-[11px] text-subtle">{n.eventType}</span>
                    </div>
                    <p className={cn('mt-1 text-sm', n.isRead ? 'font-semibold' : 'font-extrabold')}>{n.title}</p>
                    <p className="text-xs text-ink-2">{n.body}</p>
                    <p className="mt-1 text-[11px] text-subtle">{formatDateTimeWIB(n.createdAt)}</p>
                  </div>
                  {!n.isRead && (
                    <Button size="sm" variant="secondary" loading={markRead.isPending && markRead.variables === n.notificationId} onClick={() => markRead.mutate(n.notificationId)}>
                      Tandai dibaca
                    </Button>
                  )}
                </li>
              ))}
            </ul>
            <Pagination meta={data!.meta} onPageChange={setPage} />
          </>
        )}
      </Card>

      {scope === 'admin' && <SendNotificationModal open={sendOpen} onClose={() => setSendOpen(false)} />}
    </>
  )
}
