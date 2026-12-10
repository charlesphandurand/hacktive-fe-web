import { getData, getPage, sendData } from '../lib/axios'
import type { Transaction } from '../types/database.types'
import type { FailureGroup, ProcessRetryQueueResult, RetryQueueItem, RetryQueueSummary } from '../types/feature.types'

export interface RetryQueueQuery {
  page?: number
  limit?: number
  status?: 'RETRY_QUEUE' | 'FAILED'
  reason?: FailureGroup
  billerId?: number
  search?: string
}

// ADMIN_OPS, SUPER_ADMIN
export const transactionsApi = {
  retryQueue: (q: RetryQueueQuery) => getPage<RetryQueueItem>('/admin/transactions/retry-queue', q),
  retryQueueSummary: () => getData<RetryQueueSummary>('/admin/transactions/retry-queue/summary'),
  processRetryQueue: () => sendData<ProcessRetryQueueResult>('post', '/admin/transactions/retry-queue'),
  retryOne: (id: number) => sendData<Transaction>('post', `/admin/transactions/${id}/retry`),
}
