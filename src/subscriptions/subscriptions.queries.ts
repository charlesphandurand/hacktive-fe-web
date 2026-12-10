import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { BillerCategory, MandateStatus } from '../types/database.types'
import type { MandateDetail } from '../types/feature.types'
import { subscriptionsApi } from './subscriptions.api'

export const subKeys = {
  all: ['subscriptions'] as const,
  list: (q: object) => ['subscriptions', 'list', q] as const,
  detail: (id: number) => ['subscriptions', 'detail', id] as const,
  calendar: (month: string) => ['subscriptions', 'calendar', month] as const,
}

export function useMandates(q: { status?: MandateStatus; category?: BillerCategory }) {
  return useQuery({ queryKey: subKeys.list(q), queryFn: () => subscriptionsApi.list(q), placeholderData: keepPreviousData })
}

export function useMandateDetail(id: number) {
  return useQuery({ queryKey: subKeys.detail(id), queryFn: () => subscriptionsApi.detail(id) })
}

export function useCalendar(month: string) {
  return useQuery({ queryKey: subKeys.calendar(month), queryFn: () => subscriptionsApi.calendar(month), placeholderData: keepPreviousData })
}

/** Pause / resume / terminate with optimistic status on the detail cache. */
export function useUpdateMandateStatus(id: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: { status: MandateStatus; reason?: string }) => subscriptionsApi.updateStatus(id, body),
    onMutate: async ({ status }) => {
      await qc.cancelQueries({ queryKey: subKeys.detail(id) })
      const prev = qc.getQueryData<MandateDetail>(subKeys.detail(id))
      if (prev) qc.setQueryData<MandateDetail>(subKeys.detail(id), { ...prev, status })
      return { prev }
    },
    onError: (_e, _v, ctx) => ctx?.prev && qc.setQueryData(subKeys.detail(id), ctx.prev),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: subKeys.all })
      qc.invalidateQueries({ queryKey: ['notifications'] })
    },
  })
}

