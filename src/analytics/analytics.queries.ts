import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query'
import type { BillerCategory } from '../types/database.types'
import type { DateRangeQuery, FbiGranularity } from '../types/feature.types'
import { analyticsApi } from './analytics.api'

export function useFbiSummary(q: DateRangeQuery & { granularity: FbiGranularity }) {
  return useQuery({ queryKey: ['analytics', 'fbi', q], queryFn: () => analyticsApi.fbiSummary(q), placeholderData: keepPreviousData })
}

export function useBillerAnalytics(q: DateRangeQuery & { category?: BillerCategory }) {
  return useQuery({ queryKey: ['analytics', 'billers', q], queryFn: () => analyticsApi.billers(q), placeholderData: keepPreviousData })
}

export function useMandateKpis() {
  return useQuery({ queryKey: ['analytics', 'mandates'], queryFn: analyticsApi.mandates })
}

/** Downloads the CSV through a Blob so the Bearer token is sent (a plain <a href> could not). */
export function useExportCsv() {
  return useMutation({
    mutationFn: analyticsApi.exportCsv,
    onSuccess: ({ filename, csv }) => {
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      a.click()
      URL.revokeObjectURL(url)
    },
  })
}
