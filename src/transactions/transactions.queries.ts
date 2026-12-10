import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { transactionsApi, type CustomerTxQuery, type RetryQueueQuery } from './transactions.api'

export const txKeys = {
  mine: (q: CustomerTxQuery) => ['transactions', 'mine', q] as const,
  receipt: (id: number) => ['transactions', 'receipt', id] as const,
  batchToday: ['transactions', 'batch-today'] as const,
  retryQueueAll: ['transactions', 'retry-queue'] as const,
  retryQueue: (q: RetryQueueQuery) => ['transactions', 'retry-queue', q] as const,
  audit: (q: object) => ['transactions', 'audit', q] as const,
}

export function useMyTransactions(q: CustomerTxQuery) {
  return useQuery({ queryKey: txKeys.mine(q), queryFn: () => transactionsApi.listMine(q), placeholderData: keepPreviousData })
}

export function useReceipt(id: number | null) {
  return useQuery({ queryKey: txKeys.receipt(id ?? 0), queryFn: () => transactionsApi.receipt(id!), enabled: id !== null })
}

export function useBatchToday(enabled = true) {
  return useQuery({ queryKey: txKeys.batchToday, queryFn: transactionsApi.batchToday, refetchInterval: 60_000, enabled })
}

export function useRetryQueue(q: RetryQueueQuery) {
  return useQuery({ queryKey: txKeys.retryQueue(q), queryFn: () => transactionsApi.retryQueue(q), placeholderData: keepPreviousData })
}

function useInvalidateOps() {
  const qc = useQueryClient()
  return () => {
    qc.invalidateQueries({ queryKey: txKeys.retryQueueAll })
    qc.invalidateQueries({ queryKey: txKeys.batchToday })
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

export function useAuditTrail(q: { cif?: string; accountNumber?: string } | null) {
  return useQuery({ queryKey: txKeys.audit(q ?? {}), queryFn: () => transactionsApi.audit(q!), enabled: q !== null })
}
