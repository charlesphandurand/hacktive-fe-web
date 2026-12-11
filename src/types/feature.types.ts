/** Response DTOs per feature module, 1:1 with hacktive-be-core/src/<feature>/<feature>.model.ts */
import type {
  ActorType,
  AdminUser,
  BillerCategory,
  BillerStatus,
  BillingNature,
  Money,
  Notification,
  Transaction,
  User,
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
/* ---------- transactions ---------- */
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
export interface ReadAllResult {
  updatedCount: number
  unreadCount: number
}
/* ---------- analytics ---------- */