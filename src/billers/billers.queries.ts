import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Paginated } from '../types/api.types'
import type { AdminBiller, BillerStatus } from '../types/database.types'
import type { BillerListQuery, BillerUpsertPayload } from '../types/feature.types'
import { dashboardKeys } from '../dashboard/dashboard.queries'
import { billersApi, type BillerStatusPayload } from './billers.api'

export const billerKeys = {
  all: ['billers'] as const,
  list: (q: BillerListQuery) => ['billers', 'list', q] as const,
}

export function useBillers(q: BillerListQuery) {
  // Polled so status changes from other admins / the reactivation cron show up without a reload.
  return useQuery({ queryKey: billerKeys.list(q), queryFn: ({ signal }) => billersApi.list(q, signal), placeholderData: keepPreviousData, refetchInterval: 30_000 })
}

/**
 * Backend has no admin GET /admin/billers/:id, so the edit form reads from the catalog.
 * shortcut: pages through the catalog 100 at a time, upgrade when BE adds GET /admin/billers/:id.
 */
export function useBillerById(id: number | null) {
  return useQuery({
    queryKey: [...billerKeys.all, 'by-id', id],
    enabled: id !== null,
    queryFn: async ({ signal }) => {
      for (let page = 1; ; page++) {
        const res = await billersApi.list({ page, limit: 100 }, signal)
        const found = res.items.find((b) => b.billerId === id)
        if (found) return found
        if (page >= res.meta.totalPages) throw new Error('Biller tidak ditemukan')
      }
    },
  })
}

export function useSaveBiller() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, body, initialStatus }: { id?: number; body: BillerUpsertPayload; initialStatus?: BillerStatus }) => {
      const saved = id ? await billersApi.update(id, body) : await billersApi.create(body)
      // POST /admin/billers has no status field: apply a non-ACTIVE initial status in a second call
      if (!id && initialStatus && initialStatus !== saved.status) return billersApi.setStatus(saved.billerId, { status: initialStatus, reason: 'Status awal saat biller didaftarkan' })
      return saved
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: billerKeys.all }),
  })
}

/** Circuit breaker toggle with optimistic update on every cached list page. */
export function useSetBillerStatus() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: { id: number } & BillerStatusPayload) => billersApi.setStatus(id, body),
    onMutate: async ({ id, status }) => {
      await qc.cancelQueries({ queryKey: billerKeys.all })
      const snapshot = qc.getQueriesData<Paginated<AdminBiller>>({ queryKey: billerKeys.all })
      qc.setQueriesData<Paginated<AdminBiller>>({ queryKey: [...billerKeys.all, 'list'] }, (old) =>
        old ? { ...old, items: old.items.map((b) => (b.billerId === id ? { ...b, status } : b)) } : old,
      )
      return { snapshot }
    },
    onError: (_e, _v, ctx) => ctx?.snapshot.forEach(([key, data]) => qc.setQueryData(key, data)),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: billerKeys.all })
      qc.invalidateQueries({ queryKey: dashboardKeys.all })
    },
  })
}

export function useDeleteBiller() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: billersApi.remove,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: billerKeys.all })
      qc.invalidateQueries({ queryKey: dashboardKeys.all })
    },
  })
}
