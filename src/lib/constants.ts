import type {
  AdminRole,
  BillerCategory,
  BillerStatus,
  MandateStatus,
  NotificationCategory,
  TransactionStatus,
} from '../types/database.types'

export const API_BASE_URL: string = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000/api/v1'

export const ADMIN_ROLES: AdminRole[] = ['ADMIN_OPS', 'ADMIN_BIZ', 'SUPER_ADMIN']
export const BILLER_CATEGORIES: BillerCategory[] = ['STREAMING', 'UTILITIES', 'SAAS', 'TELCO']
export const BILLER_STATUSES: BillerStatus[] = ['ACTIVE', 'MAINTENANCE', 'INACTIVE']
export const MANDATE_STATUSES: MandateStatus[] = ['ACTIVE', 'PAUSED', 'TERMINATED']
export const TRANSACTION_STATUSES: TransactionStatus[] = ['PENDING', 'SUCCESS', 'FAILED', 'RETRY_QUEUE']
export const NOTIFICATION_CATEGORIES: NotificationCategory[] = [
  'SUBSCRIPTION',
  'TRANSACTION',
  'SECURITY',
  'OPERATIONS',
  'SYSTEM',
  'PROMO',
]
export const MAX_RETRY_COUNT = 3

export const CATEGORY_LABEL: Record<BillerCategory, string> = {
  STREAMING: 'Streaming',
  UTILITIES: 'Utilitas',
  SAAS: 'SaaS',
  TELCO: 'Telco & Internet',
}

/** Figma category swatches (Distribusi per kategori). */
export const CATEGORY_COLOR: Record<BillerCategory, string> = {
  STREAMING: '#f15a24',
  UTILITIES: '#70e1e5',
  SAAS: '#9eb4f9',
  TELCO: '#ffc634',
}

export const ROLE_LABEL: Record<AdminRole, string> = {
  ADMIN_OPS: 'Admin Operasional',
  ADMIN_BIZ: 'Admin Bisnis',
  SUPER_ADMIN: 'Super Admin',
}

/**
 * RBAC matrix — mirrors requireAdminRole(...) in hacktive-be-core routes.
 * SUPER_ADMIN always passes (backend authorize.ts).
 */
export const PERMISSIONS = {
  'billers:view': ['ADMIN_OPS', 'ADMIN_BIZ'],
  'billers:write': ['ADMIN_BIZ'],
  'billers:status': ['ADMIN_OPS', 'ADMIN_BIZ'],
  'transactions:ops': ['ADMIN_OPS'],
  'scheduler:view': ['ADMIN_OPS', 'ADMIN_BIZ'],
  'scheduler:run': ['ADMIN_OPS'],
  'notifications:view': ['ADMIN_OPS', 'ADMIN_BIZ'],
  'notifications:send': ['ADMIN_OPS'],
  'analytics:view': ['ADMIN_BIZ'],
} as const satisfies Record<string, readonly AdminRole[]>

export type Permission = keyof typeof PERMISSIONS

export function can(role: AdminRole | undefined, permission: Permission): boolean {
  if (!role) return false
  if (role === 'SUPER_ADMIN') return true
  return (PERMISSIONS[permission] as readonly AdminRole[]).includes(role)
}
