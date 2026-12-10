import {
  BarChart3,
  Bell,
  CalendarDays,
  CalendarClock,
  FileSearch,
  Home,
  LayoutGrid,
  ReceiptText,
  RefreshCw,
  Repeat,
  Store,
  type LucideIcon,
} from 'lucide-react'
import { can, type Permission } from '../../lib/constants'
import type { ActorType, AdminRole } from '../../types/database.types'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  group: string
  permission?: Permission
  badge?: 'retryQueue' | 'unread'
}

export const ADMIN_NAV: NavItem[] = [
  { to: '/admin/batch', label: 'Batch Analytics', icon: LayoutGrid, group: 'Operasional', permission: 'transactions:ops' },
  { to: '/admin/billers', label: 'Biller & Jadwal', icon: Store, group: 'Operasional', permission: 'billers:view' },
  { to: '/admin/retry-queue', label: 'Retry Queue', icon: RefreshCw, group: 'Operasional', permission: 'transactions:ops', badge: 'retryQueue' },
  { to: '/admin/scheduler', label: 'Scheduler', icon: CalendarClock, group: 'Operasional', permission: 'scheduler:view' },
  { to: '/admin/audit', label: 'Audit Transaksi', icon: FileSearch, group: 'Operasional', permission: 'transactions:ops' },
  { to: '/admin/notifications', label: 'Notifikasi', icon: Bell, group: 'Operasional', permission: 'notifications:view', badge: 'unread' },
  { to: '/admin/analytics', label: 'Fee-Based Income', icon: BarChart3, group: 'Bisnis', permission: 'analytics:view' },
]

export const CUSTOMER_NAV: NavItem[] = [
  { to: '/app', label: 'Ringkasan', icon: Home, group: 'wondr SubSync' },
  { to: '/app/subscriptions', label: 'Langganan', icon: Repeat, group: 'wondr SubSync' },
  { to: '/app/calendar', label: 'Kalender Tagihan', icon: CalendarDays, group: 'wondr SubSync' },
  { to: '/app/transactions', label: 'Riwayat & E-Receipt', icon: ReceiptText, group: 'wondr SubSync' },
  { to: '/app/notifications', label: 'Notifikasi', icon: Bell, group: 'wondr SubSync', badge: 'unread' },
]

export function navFor(actorType: ActorType | null, role?: AdminRole): NavItem[] {
  if (actorType === 'CUSTOMER') return CUSTOMER_NAV
  if (actorType === 'ADMIN') return ADMIN_NAV.filter((n) => !n.permission || can(role, n.permission))
  return []
}

export function homePath(actorType: ActorType | null, role?: AdminRole): string {
  return navFor(actorType, role)[0]?.to ?? '/login'
}
