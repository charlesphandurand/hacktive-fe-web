import { Bell, ChevronRight, Clock, LogOut, Menu, X } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useLogout, useMe } from '../../auth/auth.queries'
import { can, ROLE_LABEL } from '../../lib/constants'
import { formatLongDateWIB, formatTimeWIB } from '../../lib/date'
import { useUnreadCount } from '../../notifications/notifications.queries'
import { useAuthStore } from '../../stores/useAuthStore'
import { useUiStore } from '../../stores/useUiStore'
import { useBatchToday } from '../../transactions/transactions.queries'
import { cn } from '../ui/cn'
import { Logo } from './Logo'
import { navFor, type NavItem } from './nav'

function initials(name?: string) {
  return (name ?? '?')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('')
}

function useClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000)
    return () => clearInterval(t)
  }, [])
  return now
}

function useSessionView() {
  const actorType = useAuthStore((s) => s.actorType)
  const admin = useAuthStore((s) => s.admin)
  const user = useAuthStore((s) => s.user)
  const name = admin?.fullName ?? user?.fullName ?? ''
  const handle = admin ? admin.username : (user?.email ?? '')
  const roleLine = admin ? `${admin.role} · ${ROLE_LABEL[admin.role]}` : user ? `CIF ${user.cifNumber}` : ''
  return { actorType, role: admin?.role, name, handle, roleLine }
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { actorType, role, name, roleLine } = useSessionView()
  const items = navFor(actorType, role)
  const scope = actorType === 'ADMIN' ? 'admin' : 'customer'
  const unread = useUnreadCount(scope, actorType !== null && (actorType === 'CUSTOMER' || can(role, 'notifications:view')))
  const batch = useBatchToday(actorType === 'ADMIN' && can(role, 'transactions:ops'))
  const badges: Record<NonNullable<NavItem['badge']>, number> = { unread, retryQueue: batch.data?.counts.retryQueue ?? 0 }
  const groups = [...new Set(items.map((i) => i.group))]

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 shrink-0 items-center border-b border-track px-6">
        <Logo subtitle={actorType === 'ADMIN' ? 'Ops Portal' : 'Web Nasabah'} />
      </div>
      <nav className="flex-1 overflow-y-auto px-4 pt-5" aria-label="Navigasi utama">
        {groups.map((g) => (
          <div key={g} className="mb-4">
            <p className="px-3 pb-2 text-[11px] font-bold tracking-[0.66px] text-subtle uppercase">{g}</p>
            <ul className="flex flex-col gap-1">
              {items
                .filter((i) => i.group === g)
                .map((item) => {
                  const count = item.badge ? badges[item.badge] : 0
                  return (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        end={item.to === '/app'}
                        onClick={onNavigate}
                        className={({ isActive }) =>
                          cn('flex h-11 items-center gap-3 rounded-full px-3 text-sm text-ink transition', isActive ? 'bg-lime font-bold' : 'font-semibold hover:bg-divider')
                        }
                      >
                        <item.icon className="size-5 shrink-0" aria-hidden />
                        <span className="flex-1 truncate">{item.label}</span>
                        {count > 0 && (
                          <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-bold', item.badge === 'retryQueue' ? 'bg-brand-soft text-brand-ink' : 'bg-danger-soft text-danger')}>
                            {count > 99 ? '99+' : count}
                          </span>
                        )}
                      </NavLink>
                    </li>
                  )
                })}
            </ul>
          </div>
        ))}
      </nav>
      <div className="p-4">
        <div className="flex items-center gap-3 rounded-2xl bg-teal-soft p-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-teal text-xs font-extrabold">{initials(name)}</span>
          <span className="min-w-0">
            <span className="block truncate text-[13px] font-bold">{name}</span>
            <span className="block truncate text-[11px] font-semibold text-muted">{roleLine}</span>
          </span>
        </div>
      </div>
    </div>
  )
}

export function AppShell() {
  useMe()
  const { mobileNavOpen, setMobileNavOpen } = useUiStore()
  const location = useLocation()
  const navigate = useNavigate()
  const logout = useLogout()
  const now = useClock()
  const { actorType, role, name, handle } = useSessionView()
  const current = navFor(actorType, role).find((i) => (i.to === '/app' ? location.pathname === '/app' : location.pathname.startsWith(i.to)))
  const scope = actorType === 'ADMIN' ? 'admin' : 'customer'
  const unread = useUnreadCount(scope, actorType !== null && (actorType === 'CUSTOMER' || can(role, 'notifications:view')))

  useEffect(() => setMobileNavOpen(false), [location.pathname, setMobileNavOpen])

  return (
    <div className="min-h-full bg-canvas">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-line bg-white lg:block">
        <SidebarContent />
      </aside>

      {/* Mobile drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-40 bg-ink/50 lg:hidden" onClick={() => setMobileNavOpen(false)}>
          <aside className="relative h-full w-72 max-w-[85vw] bg-white shadow-pop" onClick={(e) => e.stopPropagation()}>
            <button type="button" aria-label="Tutup menu" onClick={() => setMobileNavOpen(false)} className="absolute top-3.5 right-3 z-10 flex size-9 items-center justify-center rounded-full bg-divider">
              <X className="size-4" />
            </button>
            <SidebarContent onNavigate={() => setMobileNavOpen(false)} />
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-line bg-white px-4 sm:px-8">
          <div className="flex min-w-0 items-center gap-2">
            <button type="button" aria-label="Buka menu" onClick={() => setMobileNavOpen(true)} className="flex size-10 items-center justify-center rounded-full hover:bg-divider lg:hidden">
              <Menu className="size-5" />
            </button>
            <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-[13px]">
              <span className="hidden font-semibold text-muted sm:inline">{current?.group ?? 'SubSync'}</span>
              <ChevronRight className="hidden size-4 text-subtle sm:block" />
              <span className="truncate font-bold">{current?.label ?? ''}</span>
            </nav>
          </div>
          <div className="flex items-center gap-2 sm:gap-4">
            <span className="hidden items-center gap-2 text-[13px] font-semibold text-ink-2 md:flex">
              <Clock className="size-4" /> {formatLongDateWIB(now)} · {formatTimeWIB(now)} WIB
            </span>
            <Link to={actorType === 'ADMIN' ? '/admin/notifications' : '/app/notifications'} aria-label={`Notifikasi, ${unread} belum dibaca`} className="relative flex size-10 items-center justify-center rounded-full bg-divider hover:bg-track">
              <Bell className="size-5" />
              {unread > 0 && <span className="absolute top-2 right-2.5 size-2 rounded-full bg-brand" />}
            </Link>
            <div className="flex items-center gap-2 border-l border-line pl-2 sm:pl-4">
              <span className="flex size-9 items-center justify-center rounded-full bg-teal text-xs font-extrabold">{initials(name)}</span>
              <span className="hidden flex-col sm:flex">
                <span className="text-[13px] leading-4 font-bold">{name}</span>
                <span className="text-[11px] font-semibold text-muted">{handle}</span>
              </span>
              <button
                type="button"
                aria-label="Keluar"
                title="Keluar"
                onClick={() => logout.mutate(undefined, { onSettled: () => navigate('/login', { replace: true }) })}
                className="flex size-9 items-center justify-center rounded-full text-muted hover:bg-divider hover:text-ink"
              >
                <LogOut className="size-4" />
              </button>
            </div>
          </div>
        </header>
        <main className="mx-auto flex w-full max-w-[1400px] flex-col gap-4 px-4 py-6 sm:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        <h1 className="text-2xl leading-[30px] font-extrabold text-ink">{title}</h1>
        {subtitle && <p className="text-[13px] font-medium text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 md:gap-3">{actions}</div>}
    </div>
  )
}
