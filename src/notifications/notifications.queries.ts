import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { notificationsApi } from './notifications.api'

const key = ['notifications', 'admin'] as const

/** Navbar inbox: newest 8 + unread count, polled every 30 s. */
export function useAdminInbox() {
  return useQuery({ queryKey: key, queryFn: ({ signal }) => notificationsApi.inbox(8, signal), refetchInterval: 30_000 })
}

export function useMarkRead() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: notificationsApi.markRead, onSuccess: () => qc.invalidateQueries({ queryKey: key }) })
}

export function useMarkAllRead() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: notificationsApi.markAllRead, onSuccess: () => qc.invalidateQueries({ queryKey: key }) })
}
