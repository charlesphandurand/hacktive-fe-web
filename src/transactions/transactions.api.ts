import { getData, getPage, sendData } from '../lib/axios'
import type { Transaction, TransactionStatus } from '../types/database.types'
import type { AuditTrail, BatchSummary, ProcessRetryQueueResult, RetryQueueItem, TransactionReceipt } from '../types/feature.types'

export interface CustomerTxQuery {
  page?: number
  limit?: number
  status?: TransactionStatus
  mandateId?: number
  fromDate?: string
  toDate?: string
}

export interface RetryQueueQuery {
  page?: number
  limit?: number
  status?: 'RETRY_QUEUE' | 'FAILED'
}

export const transactionsApi = {
  // customer
  listMine: (q: CustomerTxQuery) => getPage<Transaction>('/transactions', q),
  receipt: (id: number) => getData<TransactionReceipt>(`/transactions/${id}/receipt`),
  // admin (ADMIN_OPS, SUPER_ADMIN)
  batchToday: () => getData<BatchSummary>('/admin/transactions/batches/today'),
  retryQueue: (q: RetryQueueQuery) => getPage<RetryQueueItem>('/admin/transactions/retry-queue', q),
  processRetryQueue: () => sendData<ProcessRetryQueueResult>('post', '/admin/transactions/retry-queue'),
  retryOne: (id: number) => sendData<Transaction>('post', `/admin/transactions/${id}/retry`),
  audit: (q: { cif?: string; accountNumber?: string }) => getData<AuditTrail>('/admin/transactions/audit', q),
}
