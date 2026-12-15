import type { BillerCategory, BillerStatus, BillingNature, Money, TransactionStatus } from '../types/database.types'

export interface OverviewQuery {
  fromDate?: string
  toDate?: string
  category?: BillerCategory
}

export interface Overview {
  fromDate: string
  toDate: string
  category: BillerCategory | null
  kpi: {
    total: number
    success: number
    failed: number
    retry: number
    pending: number
    successRatePercent: string
    settledVolume: Money
    feeBasedIncome: Money
  }
  trend: { date: string; success: number; failed: number; retry: number }[]
  categories: { category: BillerCategory; total: number }[]
  topBillers: {
    billerId: number
    billerCode: string
    displayName: string
    category: BillerCategory
    total: number
    success: number
    failed: number
    retry: number
    successRatePercent: string
  }[]
}

export type BillerHealthLevel = 'NORMAL' | 'WASPADA' | 'DEGRADED' | 'MAINTENANCE' | 'INACTIVE'
export type Settlement = 'NORMAL' | 'TERTUNDA' | 'DITUNDA'

export interface BillerHealth {
  billerId: number
  billerCode: string
  displayName: string
  category: BillerCategory
  status: BillerStatus
  activeMandates: number
  todayTotal: number
  todaySuccess: number
  todayFailed: number
  todayRetry: number
  successRatePercent: string | null
  /** Partner-side error rate today (excludes customer-side 422 BALANCE failures). */
  errorRatePercent: string
  /** Simulated partner p95; the BE returns a fresh sample on every poll. */
  latencyP95Ms: number | null
  health: BillerHealthLevel
  settlement: Settlement
  retryQueue: number
  /** First partner timeout today while actively degraded or recovering with queued retries. */
  incidentSince: string | null
  lastTransactionStatus: TransactionStatus | null
  lastTransactionAt: string | null
  lastSuccessAt: string | null
  lastPartnerErrorAt: string | null
  consecutiveSuccesses: number
  isRecovering: boolean
}

export interface Incident {
  biller: BillerHealth & {
    endpointUrl: string
    billingNature: BillingNature
    maintenanceReason: string | null
    reactivateAt: string | null
  }
  thresholdMs: number
  latency: { at: string; p95Ms: number }[]
  impact: { heldTransactions: number; heldAmount: Money; heldFee: Money; activeMandates: number }
  events: { at: string; title: string; detail: string; tone: 'danger' | 'warning' | 'info' | 'success' }[]
}
