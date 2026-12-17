import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { dashboardApi } from './dashboard.api'
import type { OverviewQuery } from './dashboard.types'

/** Polling intervals: data refreshes without a reload (pauses while the tab is hidden). */
export const LIVE_MS = { overview: 15_000, health: 10_000 } as const

export const dashboardKeys = {
  all: ['dashboard'] as const,
  overview: (q: OverviewQuery) => ['dashboard', 'overview', q] as const,
  health: ['dashboard', 'biller-health'] as const,
  incident: (id: number) => ['dashboard', 'incident', id] as const,
}

export function useOverview(q: OverviewQuery, enabled = true) {
  return useQuery({ queryKey: dashboardKeys.overview(q), queryFn: ({ signal }) => dashboardApi.overview(q, signal), placeholderData: keepPreviousData, refetchInterval: LIVE_MS.overview, enabled })
}

export function useBillerHealth(enabled = true) {
  return useQuery({ queryKey: dashboardKeys.health, queryFn: ({ signal }) => dashboardApi.billerHealth(signal), refetchInterval: LIVE_MS.health, enabled })
}

export function useIncident(billerId: number | null) {
  return useQuery({
    queryKey: dashboardKeys.incident(billerId ?? 0),
    queryFn: ({ signal }) => dashboardApi.incident(billerId!, signal),
    enabled: billerId !== null,
    placeholderData: keepPreviousData,
    refetchInterval: LIVE_MS.health,
  })
}
