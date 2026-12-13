import { LayoutGrid, RefreshCw, Siren, Store, type LucideIcon } from 'lucide-react'
import { can, type Permission } from '../../lib/constants'
import type { AdminRole } from '../../types/database.types'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  group: string
  permission: Permission
  badge?: 'retryQueue' | 'incidents'
}

/** Figma web-admin sidebar: exactly these four menus. */
export const ADMIN_NAV: NavItem[] = [
  { to: '/admin/batch', label: 'Batch Analytics', icon: LayoutGrid, group: 'Operasional', permission: 'dashboard:view' },
  { to: '/admin/billers', label: 'Biller & Jadwal', icon: Store, group: 'Operasional', permission: 'billers:view' },
  { to: '/admin/retry-queue', label: 'Retry Queue', icon: RefreshCw, group: 'Operasional', permission: 'transactions:ops', badge: 'retryQueue' },
  { to: '/admin/incidents', label: 'Insiden Biller', icon: Siren, group: 'Operasional', permission: 'dashboard:view', badge: 'incidents' },
]

export function navFor(role?: AdminRole): NavItem[] {
  return role ? ADMIN_NAV.filter((n) => can(role, n.permission)) : []
}

export function homePath(role?: AdminRole): string {
  return navFor(role)[0]?.to ?? '/login'
}
