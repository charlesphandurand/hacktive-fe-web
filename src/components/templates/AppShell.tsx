import { ChevronDown, ChevronRight, Clock, LogOut, Menu, PanelLeftClose, PanelLeftOpen, UserRound, X } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { useLogout, useMe } from '../../auth/auth.queries'
import { can, ROLE_LABEL } from '../../lib/constants'
import { formatLongDateWIB, formatTimeWIB } from '../../lib/date'
import { useAuthStore } from '../../stores/useAuthStore'
import { useUiStore } from '../../stores/useUiStore'
import { useBillerHealth } from '../../dashboard/dashboard.queries'
import { useRetryQueueSummary } from '../../transactions/transactions.queries'
import { cn } from '../atoms/cn'
import { Logo } from '../atoms/Logo'
import { Button } from '../atoms/Button'
import { RowMenu } from '../molecules/Menu'
import { Modal } from '../organisms/Overlay'
import { NotificationBell } from '../../notifications/components/NotificationBell'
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
  const admin = useAuthStore((s) => s.admin)
  return { role: admin?.role, name: admin?.fullName ?? '', handle: admin?.username ?? '', roleLine: admin ? ROLE_LABEL[admin.role] : '' }
}

/** Badge counts; queries are only enabled for roles that may call them. */
function useNavBadges(role: ReturnType<typeof useSessionView>['role']) {
  const queue = useRetryQueueSummary(can(role, 'transactions:ops'))
  const health = useBillerHealth(can(role, 'dashboard:view'))
  return {
    retryQueue: queue.data?.total ?? 0,
    incidents: health.data?.filter((h) => h.health === 'DEGRADED').length ?? 0,
  }
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { role, name, roleLine } = useSessionView()
  const items = navFor(role)
  const badges: Record<NonNullable<NavItem['badge']>, number> = useNavBadges(role)
  const groups = [...new Set(items.map((i) => i.group))]

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 shrink-0 items-center border-b border-track px-6">
        <Logo subtitle="Ops Portal" />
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
        <Link to="/admin/profile" title="Profil & pengguna" className="flex items-center gap-3 rounded-2xl bg-teal-soft p-3 hover:ring-[1.5px] hover:ring-teal">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-teal text-xs font-extrabold">{initials(name)}</span>
          <span className="min-w-0">
            <span className="block truncate text-[13px] font-bold">{name}</span>
            <span className="block truncate text-[11px] font-semibold text-muted">{roleLine}</span>
          </span>
        </Link>
      </div>
    </div>
  )
}

export function AppShell() {
  useMe()
  const mobileNavOpen = useUiStore((s) => s.mobileNavOpen)
  const setMobileNavOpen = useUiStore((s) => s.setMobileNavOpen)
  const sidebarOpen = useUiStore((s) => s.sidebarOpen)
  const toggleSidebar = useUiStore((s) => s.toggleSidebar)
  const location = useLocation()
  const navigate = useNavigate()
  const logout = useLogout()
  const now = useClock()
  const { role, name, handle } = useSessionView()
  const current = location.pathname.startsWith('/admin/profile')
    ? { group: 'Akun', label: 'Profil & Pengguna' }
    : navFor(role).find((i) => location.pathname.startsWith(i.to))
  // Sub-page crumb (form pages live under a menu path but are not menus themselves)
  const sub = location.pathname.endsWith('/billers/new') ? 'Tambah Biller' : location.pathname.endsWith('/edit') ? 'Ubah Biller' : null

  const [confirmLogout, setConfirmLogout] = useState(false)

  useEffect(() => setMobileNavOpen(false), [location.pathname, setMobileNavOpen])

  return (
    <div className="min-h-full bg-canvas">
      {/* Desktop sidebar */}
      <aside className={cn('fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-line bg-white', sidebarOpen && 'lg:block')}>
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

      <div className={cn('transition-[padding]', sidebarOpen && 'lg:pl-64')}>
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-line bg-white px-4 sm:px-8">
          <div className="flex min-w-0 items-center gap-2">
            <button type="button" aria-label="Buka menu" onClick={() => setMobileNavOpen(true)} className="flex size-10 items-center justify-center rounded-full hover:bg-divider lg:hidden">
              <Menu className="size-5" />
            </button>
            <button
              type="button"
              aria-label={sidebarOpen ? 'Sembunyikan sidebar' : 'Tampilkan sidebar'}
              title={sidebarOpen ? 'Sembunyikan sidebar' : 'Tampilkan sidebar'}
              aria-expanded={sidebarOpen}
              onClick={toggleSidebar}
              className="hidden size-10 items-center justify-center rounded-full text-ink-2 hover:bg-divider lg:flex"
            >
              {sidebarOpen ? <PanelLeftClose className="size-5" /> : <PanelLeftOpen className="size-5" />}
            </button>
            <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-[13px]">
              <span className="hidden font-semibold text-muted sm:inline">{current?.group ?? 'SubSync'}</span>
              <ChevronRight className="hidden size-4 text-subtle sm:block" />
              {sub && current && 'to' in current ? (
                <>
                  <Link to={current.to} className="hidden truncate font-semibold text-muted hover:text-ink sm:inline">{current.label}</Link>
                  <ChevronRight className="hidden size-4 text-subtle sm:block" />
                  <span className="truncate font-bold">{sub}</span>
                </>
              ) : (
                <span className="truncate font-bold">{current?.label ?? ''}</span>
              )}
            </nav>
          </div>
          <div className="flex items-center gap-2 sm:gap-4">
            <span className="hidden items-center gap-2 text-[13px] font-semibold text-ink-2 md:flex">
              <Clock className="size-4" /> {formatLongDateWIB(now)} · {formatTimeWIB(now)} WIB
            </span>
            <span title="Latensi biller disimulasikan oleh backend" className="hidden rounded-full bg-yellow px-2.5 py-1 text-[11px] font-extrabold tracking-wide text-ink sm:inline">
              SIMULATION
            </span>
            <NotificationBell />
            <div className="border-l border-line pl-2 sm:pl-4">
              <RowMenu
                label={`Menu akun ${name} ${handle}`}
                trigger={
                  <>
                    <span aria-hidden="true" className="-mx-3.5 flex size-8 items-center sm:mr-0 justify-center rounded-full bg-teal text-xs font-extrabold">{initials(name)}</span>
                    <span className="hidden flex-col text-left sm:flex">
                      <span className="text-[13px] leading-4 font-bold">{name}</span>
                      <span className="text-[11px] leading-3 font-semibold text-muted">{handle}</span>
                    </span>
                    <ChevronDown className="hidden text-muted sm:block" />
                  </>
                }
                items={[
                  { label: 'Profil saya', icon: <UserRound />, onSelect: () => navigate('/admin/profile') },
                  { label: 'Keluar', icon: <LogOut />, danger: true, onSelect: () => setConfirmLogout(true) },
                ]}
              />
            </div>
          </div>
        </header>
        <main className="mx-auto flex w-full max-w-[1400px] flex-col gap-4 px-4 py-6 sm:px-8">
          <Outlet />
        </main>
        <Modal
          open={confirmLogout}
          onClose={() => setConfirmLogout(false)}
          icon={<LogOut />}
          title="Keluar?"
          subtitle={handle}
          footer={
            <>
              <Button variant="secondary" onClick={() => setConfirmLogout(false)}>
                Batal
              </Button>
              <Button variant="danger" icon={<LogOut className="size-4" />} loading={logout.isPending} onClick={() => logout.mutate(undefined, { onSettled: () => navigate('/login', { replace: true }) })}>
                Keluar
              </Button>
            </>
          }
        >
          <p className="text-sm text-ink-2">Filter dan form yang belum disimpan akan hilang.</p>
        </Modal>
      </div>
    </div>
  )
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      {/* basis-72 + grow: a long subtitle wraps instead of pushing the controls to a new row */}
      <div className="min-w-0 max-w-full flex-1 basis-72">
        <h1 className="text-2xl leading-[30px] font-extrabold text-ink">{title}</h1>
        {subtitle && <p className="text-[13px] font-medium text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex w-full flex-wrap items-center gap-2 md:ml-auto md:w-auto md:justify-end md:gap-3">{actions}</div>}
    </div>
  )
}
