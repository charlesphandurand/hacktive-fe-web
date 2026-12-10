import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Paginated } from '../types/api.types'
import type { AdminBiller, BillerStatus } from '../types/database.types'
import type { BillerListQuery, BillerUpsertPayload } from '../types/feature.types'
import { billersApi } from './billers.api'

export const billerKeys = {
  all: ['billers'] as const,
  list: (q: BillerListQuery) => ['billers', 'list', q] as const,
}

export function useBillers(q: BillerListQuery) {
  return useQuery({ queryKey: billerKeys.list(q), queryFn: () => billersApi.list(q), placeholderData: keepPreviousData })
}

/**
 * Backend has no admin GET /admin/billers/:id, so the edit form reads from the catalog.
 * shortcut: scans first 100 billers, upgrade when BE adds GET /admin/billers/:id.
 */
export function useBillerById(id: number | null) {
  return useQuery({
    queryKey: [...billerKeys.all, 'by-id', id],
    enabled: id !== null,
    queryFn: async () => {
      const page = await billersApi.list({ page: 1, limit: 100 })
      const found = page.items.find((b) => b.billerId === id)
      if (!found) throw new Error('Biller tidak ditemukan')
      return found
    },
  })
}

export function useSaveBiller() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, body, initialStatus }: { id?: number; body: BillerUpsertPayload; initialStatus?: BillerStatus }) => {
      const saved = id ? await billersApi.update(id, body) : await billersApi.create(body)
      // POST /admin/billers has no status field: apply a non-ACTIVE initial status in a second call
      if (!id && initialStatus && initialStatus !== saved.status) return billersApi.setStatus(saved.billerId, initialStatus)
      return saved
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: billerKeys.all }),
  })
}

/** Circuit breaker toggle with optimistic update on every cached list page. */
export function useSetBillerStatus() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, status }: { id: number; status: BillerStatus }) => billersApi.setStatus(id, status),
    onMutate: async ({ id, status }) => {
      await qc.cancelQueries({ queryKey: billerKeys.all })
      const snapshot = qc.getQueriesData<Paginated<AdminBiller>>({ queryKey: billerKeys.all })
      qc.setQueriesData<Paginated<AdminBiller>>({ queryKey: [...billerKeys.all, 'list'] }, (old) =>
        old ? { ...old, items: old.items.map((b) => (b.billerId === id ? { ...b, status } : b)) } : old,
      )
      return { snapshot }
    },
    onError: (_e, _v, ctx) => ctx?.snapshot.forEach(([key, data]) => qc.setQueryData(key, data)),
    onSettled: () => qc.invalidateQueries({ queryKey: billerKeys.all }),
  })
}

export function useDeleteBiller() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: billersApi.remove, onSuccess: () => qc.invalidateQueries({ queryKey: billerKeys.all }) })
}
