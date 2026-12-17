import { useQuery } from '@tanstack/react-query'
import { schedulerApi } from './scheduler.api'

export const schedulerKeys = { status: ['scheduler', 'status'] as const }

/** Last cron runs, shown as the "Pengiriman batch harian" timeline on the biller page. */
export function useSchedulerStatus(enabled = true) {
  return useQuery({
    queryKey: schedulerKeys.status,
    queryFn: ({ signal }) => schedulerApi.status(signal),
    // Poll faster while a batch holds its lock so the progress moves without a reload.
    refetchInterval: (q) => (q.state.data?.activeLocks.length ? 5_000 : 30_000),
    enabled,
  })
}
