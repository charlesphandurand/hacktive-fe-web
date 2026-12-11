/**
 * Enum unions 1:1 with Oracle 23ai CHECK constraints (hacktive-be-core/src/<feature>/<feature>.model.ts).
 * Money fields are always 2-decimal strings, e.g. "54990.00".
 */
export type Money = string

export type ActorType = 'CUSTOMER' | 'ADMIN'
export type UserStatus = 'ACTIVE' | 'SUSPENDED'
export type AdminRole = 'ADMIN_OPS' | 'ADMIN_BIZ' | 'SUPER_ADMIN'
export type AdminStatus = 'ACTIVE' | 'SUSPENDED'
export type BillerCategory = 'STREAMING' | 'UTILITIES' | 'SAAS' | 'TELCO'
export type BillingNature = 'FIXED' | 'DYNAMIC'
export type BillerStatus = 'ACTIVE' | 'MAINTENANCE' | 'INACTIVE'
export type TransactionStatus = 'PENDING' | 'SUCCESS' | 'FAILED' | 'RETRY_QUEUE'
export type NotificationCategory =
  | 'SUBSCRIPTION'
  | 'TRANSACTION'
  | 'SECURITY'
  | 'OPERATIONS'
  | 'SYSTEM'
  | 'PROMO'
export type NotificationChannel = 'IN_APP' | 'PUSH' | 'BOTH'
export type NotificationDeliveryStatus = 'PENDING' | 'SENT' | 'FAILED' | 'SKIPPED'

/** USERS (safe DTO) */
export interface User {
  userId: number
  cifNumber: string
  email: string
  fullName: string
  phoneNumber: string
  status: UserStatus
}

/** ADMIN_USERS (safe DTO) */
export interface AdminUser {
  adminId: number
  username: string
  email: string
  fullName: string
  role: AdminRole
  status: AdminStatus
}

/** BILLERS (customer catalog DTO) */
export interface Biller {
  billerId: number
  billerCode: string
  displayName: string
  category: BillerCategory
  billingNature: BillingNature
  fixedAmount: Money
  bniFee: Money
  merchantFee: Money
  totalEstimated: Money
  regexValidator: string | null
  logoUrl: string | null
  status: BillerStatus
}

/** BILLERS (admin DTO) */
export interface AdminBiller extends Biller {
  endpointUrl: string
  createdAt: string
  maintenanceReason: string | null
  maintenanceNote: string | null
  maintenanceAt: string | null
  /** Scheduled automatic reactivation (BE cron, every minute). Null = manual. */
  reactivateAt: string | null
}

/** TRANSACTIONS */
export interface Transaction {
  transactionId: number
  mandateId: number
  accountId: number | null
  accountNumber: string | null
  billerId: number | null
  billerCode: string | null
  billerName: string | null
  category: BillerCategory | null
  customerRefNumber: string | null
  amount: Money
  feeAmount: Money
  totalDebited: Money
  status: TransactionStatus
  responseCode: string | null
  failureReason: string | null
  retryCount: number
  idempotencyKey: string
  executedAt: string
}

/** NOTIFICATIONS */
export interface Notification {
  notificationId: number
  userId: number | null
  adminId: number | null
  category: NotificationCategory
  eventType: string
  title: string
  body: string
  referenceType: string | null
  referenceId: string | null
  metadata: Record<string, unknown> | null
  channel: NotificationChannel
  deliveryStatus: NotificationDeliveryStatus
  isRead: boolean
  readAt: string | null
  createdAt: string
}
