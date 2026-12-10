import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { NotificationCategory } from '../types/database.types'
import type { NotificationListQuery } from '../types/feature.types'
import { notificationsApi, type InboxScope } from './notifications.api'

export const notificationKeys = {
  all: (scope: InboxScope) => ['notifications', scope] as const,
  list: (scope: InboxScope, q: NotificationListQuery) => ['notifications', scope, 'list', q] as const,
  preferences: ['notifications', 'preferences'] as const,
  upcoming: ['notifications', 'upcoming'] as const,
}

export function useNotifications(scope: InboxScope, query: NotificationListQuery, enabled = true) {
  return useQuery({
    queryKey: notificationKeys.list(scope, query),
    queryFn: () => notificationsApi.list(scope, query),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
    enabled,
  })
}

/** Unread badge: smallest page, reads `unreadCount`. */
export function useUnreadCount(scope: InboxScope, enabled = true) {
  const q = useNotifications(scope, { page: 1, limit: 1 }, enabled)
  return q.data?.unreadCount ?? 0
}

export function useMarkRead(scope: InboxScope) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => notificationsApi.markRead(scope, id),
    onSuccess: () => qc.invalidateQueries({ queryKey: notificationKeys.all(scope) }),
  })
}

export function useMarkAllRead(scope: InboxScope) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (category?: NotificationCategory) => notificationsApi.markAllRead(scope, category),
    onSuccess: () => qc.invalidateQueries({ queryKey: notificationKeys.all(scope) }),
  })
}

export function useSendNotification() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: notificationsApi.send,
    onSuccess: () => qc.invalidateQueries({ queryKey: notificationKeys.all('admin') }),
  })
}

export function usePreferences() {
  return useQuery({ queryKey: notificationKeys.preferences, queryFn: notificationsApi.getPreferences })
}

export function useUpdatePreferences() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: notificationsApi.updatePreferences,
    // Optimistic update: toggle feels instant, rolled back on error
    onMutate: async (next) => {
      await qc.cancelQueries({ queryKey: notificationKeys.preferences })
      const prev = qc.getQueryData(notificationKeys.preferences)
      qc.setQueryData(notificationKeys.preferences, (old: object | undefined) => (old ? { ...old, ...next } : old))
      return { prev }
    },
    onError: (_e, _v, ctx) => qc.setQueryData(notificationKeys.preferences, ctx?.prev),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: notificationKeys.preferences })
      qc.invalidateQueries({ queryKey: notificationKeys.upcoming })
    },
  })
}

export function useUpcomingPreview() {
  return useQuery({ queryKey: notificationKeys.upcoming, queryFn: notificationsApi.upcomingPreview })
}
