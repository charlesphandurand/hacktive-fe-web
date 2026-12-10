/** Response DTOs per feature module, 1:1 with hacktive-be-core/src/<feature>/<feature>.model.ts */
import type {
  Account,
  AccountStatus,
  ActorType,
  AdminUser,
  BillerCategory,
  BillerStatus,
  BillingNature,
  Mandate,
  MandateStatus,
  Money,
  Notification,
  NotificationCategory,
  NotificationChannel,
  NotificationPreference,
  Transaction,
  User,
  UserStatus,
} from './database.types'

/* ---------- auth ---------- */
export interface TokenPair {
  accessToken: string
  refreshToken: string
  expiresInSeconds: number
  actorType: ActorType
}
export interface AdminLoginResult extends TokenPair {
  actorType: 'ADMIN'
  admin: AdminUser
}
export interface CustomerLoginResult extends TokenPair {
  actorType: 'CUSTOMER'
  user: User
}
export type MeResult = { actorType: 'CUSTOMER'; user: User } | { actorType: 'ADMIN'; admin: AdminUser }

/* ---------- billers ---------- */
export interface BillerListQuery {
  category?: BillerCategory
  search?: string
  status?: BillerStatus
  page?: number
  limit?: number
}
export interface BillerUpsertPayload {
  billerCode: string
  displayName: string
  category: BillerCategory
  billingNature: BillingNature
  fixedAmount: Money
  bniFee: Money
  merchantFee: Money
  regexValidator: string | null
  endpointUrl: string
  logoUrl: string | null
}

/* ---------- subscriptions ---------- */
export interface MandateTransactionSummary {
  transactionId: number
  amount: Money
  feeAmount: Money
  totalDebited: Money
  status: Transaction['status']
  responseCode: string | null
  failureReason: string | null
  retryCount: number
  idempotencyKey: string
  executedAt: string
}
export interface MandateDetail extends Mandate {
  account: {
    accountId: number
    accountNumber: string
    accountType: string
    currency: string
    status: AccountStatus
  }
  biller: {
    billerId: number
    billerCode: string
    displayName: string
    category: BillerCategory
    billingNature: BillingNature
    fixedAmount: Money
    bniFee: Money
    status: BillerStatus
  }
  recentTransactions: MandateTransactionSummary[]
}
export interface CalendarItem {
  mandateId: number
  billerId: number
  billerCode: string
  displayName: string
  category: BillerCategory
  billingNature: BillingNature
  billingCycleDay: number
  effectiveDueDate: string
  estimatedAmount: Money
  bniFee: Money
  estimatedTotal: Money
  status: MandateStatus
}
export interface SubscriptionCalendar {
  month: string
  currency: 'IDR'
  totalEstimatedCommitment: Money
  totalEstimatedFees: Money
  totalEstimatedWithFees: Money
  activeCount: number
  items: CalendarItem[]
}

/* ---------- transactions ---------- */
export interface TransactionReceipt extends Transaction {
  accountType: string | null
  currency: string | null
  billingCycleDay: number | null
}
export type FailureGroup = 'TIMEOUT' | 'BALANCE' | 'REFERENCE' | 'OTHER'
export interface RetryQueueItem extends Transaction {
  maxRetries: number
  remainingRetries: number
  customerName: string | null
  failureGroup: FailureGroup
}
export interface RetryQueueSummary {
  total: number
  byGroup: Record<FailureGroup, number>
  billers: { billerId: number; billerName: string; count: number }[]
  topTimeout: { billerId: number; billerName: string; count: number; since: string } | null
}
export interface ProcessRetryQueueResult {
  processedCount: number
  succeededCount: number
  requeuedCount: number
  failedCount: number
  items: Transaction[]
}
export interface BatchSummary {
  businessDateWib: string
  counts: { total: number; pending: number; success: number; failed: number; retryQueue: number }
  totalVolumeSettled: Money
  totalBniFeeCollected: Money
  slaSuccessRatePercent: string
}
export interface AuditTrail {
  customer: {
    userId: number
    cifNumber: string
    email: string
    fullName: string
    phoneNumber: string
    status: UserStatus
    createdAt: string
  }
  accounts: Account[]
  mandates: {
    mandateId: number
    accountId: number
    billerId: number
    billerCode: string | null
    billerName: string | null
    customerRefNumber: string
    billingCycleDay: number
    biometricToken: string
    isBiometricVerified: boolean
    status: MandateStatus
    lastDetectedAmount: Money
    createdAt: string
  }[]
  transactions: Transaction[]
}

/* ---------- scheduler ---------- */
export type SchedulerJobName = 'DAILY_REMINDERS' | 'DAILY_AUTO_DEBIT'
export interface ReminderBatchSummary {
  jobName: 'DAILY_REMINDERS'
  businessDateWib: string
  matchedMandates: number
  notificationsSent: number
  skippedSilentMode: number
  priceHikeWarnings: number
  failures: number
  executedAt: string
}
export interface DebitBatchSummary {
  jobName: 'DAILY_AUTO_DEBIT'
  businessDateWib: string
  eligibleMandates: number
  succeeded: number
  failed: number
  queuedForRetry: number
  skippedAlreadySettled: number
  totalVolumeSettled: Money
  totalBniFeeCollected: Money
  executedAt: string
}
export interface SchedulerStatus {
  cronEnabled: boolean
  timezone: string
  activeLocks: SchedulerJobName[]
  lastRuns: {
    DAILY_REMINDERS: ReminderBatchSummary | null
    DAILY_AUTO_DEBIT: DebitBatchSummary | null
  }
}

/* ---------- notifications ---------- */
export interface NotificationInbox {
  unreadCount: number
  items: Notification[]
}
export interface NotificationListQuery {
  category?: NotificationCategory
  isRead?: 'true' | 'false'
  page?: number
  limit?: number
}
export interface ReadAllResult {
  updatedCount: number
  unreadCount: number
}
export type AdminSendTargetType = 'CUSTOMER' | 'ADMIN' | 'ALL_CUSTOMERS' | 'ALL_ADMINS'
export interface AdminSendPayload {
  targetType: AdminSendTargetType
  userId?: number
  adminId?: number
  category: NotificationCategory
  eventType: string
  title: string
  body: string
  channel: NotificationChannel
}
export interface AdminSendResult {
  targetType: AdminSendTargetType
  recipientCount: number
  sentCount: number
  deduplicatedCount: number
}
export interface UpcomingPreviewItem {
  mandateId: number
  billerId: number
  billerCode: string
  billerName: string
  billingCycleDay: number
  estimatedAmount: Money
  bniFee: Money
  totalEstimated: Money
  priceHikeDetected: boolean
  increasePercent: string
  balanceSufficient: boolean
}
export interface UpcomingPreview {
  preferences: NotificationPreference
  items: UpcomingPreviewItem[]
}

/* ---------- analytics ---------- */
export type FbiGranularity = 'daily' | 'monthly'
export interface DateRangeQuery {
  fromDate?: string
  toDate?: string
}
export interface FbiSummary {
  fromDate: string
  toDate: string
  granularity: FbiGranularity
  currency: string
  summary: {
    totalTransactions: number
    successfulDebits: number
    failedDebits: number
    retryQueueDebits: number
    successRatePercent: string
    totalVolumeRupiah: Money
    totalFeeBasedIncome: Money
  }
  series: { period: string; successfulDebits: number; volumeRupiah: Money; feeBasedIncome: Money }[]
}
export interface BillerPerformance {
  billerId: number
  billerCode: string
  displayName: string
  category: BillerCategory
  activeMandatesCount: number
  totalTransactions: number
  successfulDebits: number
  failedDebits: number
  successRatePercent: string
  totalVolumeRupiah: Money
  bniFeeBasedIncome: Money
}
export interface BillerAnalytics {
  currency: string
  byBiller: BillerPerformance[]
  byCategory: {
    category: BillerCategory
    totalTransactions: number
    totalVolumeRupiah: Money
    bniFeeBasedIncome: Money
  }[]
}
export interface MandateKpis {
  totalActiveCustomers: number
  customersWithOver3Mandates: number
  over3MandatesAdoptionPercent: string
  mandatesByStatus: { active: number; paused: number; terminated: number }
  biometricVerifiedPercent: string
}
