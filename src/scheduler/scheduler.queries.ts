import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { txKeys } from '../transactions/transactions.queries'
import { schedulerApi } from './scheduler.api'

export const schedulerKeys = { status: ['scheduler', 'status'] as const }

export function useSchedulerStatus() {
  return useQuery({ queryKey: schedulerKeys.status, queryFn: schedulerApi.status, refetchInterval: 30_000 })
}

function useAfterRun() {
  const qc = useQueryClient()
  return () => {
    qc.invalidateQueries({ queryKey: schedulerKeys.status })
    qc.invalidateQueries({ queryKey: txKeys.batchToday })
    qc.invalidateQueries({ queryKey: txKeys.retryQueueAll })
    qc.invalidateQueries({ queryKey: ['notifications'] })
  }
}

export function useRunReminders() {
  const after = useAfterRun()
  return useMutation({ mutationFn: (targetDate?: string) => schedulerApi.runReminders(targetDate), onSettled: after })
}

export function useRunDebits() {
  const after = useAfterRun()
  return useMutation({ mutationFn: (targetDate?: string) => schedulerApi.runDebits(targetDate), onSettled: after })
}
