import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { dashboardKeys, LIVE_MS } from '../dashboard/dashboard.queries'
import { transactionsApi, type RetryQueueQuery } from './transactions.api'

export const txKeys = {
  retryQueueAll: ['transactions', 'retry-queue'] as const,
  retryQueue: (q: RetryQueueQuery) => ['transactions', 'retry-queue', q] as const,
  summary: ['transactions', 'retry-queue', 'summary'] as const,
}

export function useRetryQueue(q: RetryQueueQuery, enabled = true) {
  return useQuery({ queryKey: txKeys.retryQueue(q), queryFn: ({ signal }) => transactionsApi.retryQueue(q, signal), placeholderData: keepPreviousData, enabled, refetchInterval: LIVE_MS.overview })
}

export function useRetryQueueSummary(enabled = true) {
  return useQuery({ queryKey: txKeys.summary, queryFn: ({ signal }) => transactionsApi.retryQueueSummary(signal), enabled, refetchInterval: LIVE_MS.overview })
}

function useInvalidateOps() {
  const qc = useQueryClient()
  return () => {
    qc.invalidateQueries({ queryKey: txKeys.retryQueueAll })
    qc.invalidateQueries({ queryKey: dashboardKeys.all })
  }
}

export function useRetryOne() {
  const invalidate = useInvalidateOps()
  return useMutation({ mutationFn: transactionsApi.retryOne, onSettled: invalidate })
}

export function useProcessRetryQueue() {
  const invalidate = useInvalidateOps()
  return useMutation({ mutationFn: transactionsApi.processRetryQueue, onSettled: invalidate })
}
