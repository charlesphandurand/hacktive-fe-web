import { http, getData, sendData } from '../lib/axios'
import type { ApiSuccess } from '../types/api.types'
import type { Notification, NotificationCategory, NotificationPreference } from '../types/database.types'
import type {
  AdminSendPayload,
  AdminSendResult,
  NotificationInbox,
  NotificationListQuery,
  ReadAllResult,
  UpcomingPreview,
} from '../types/feature.types'

/** Admin inbox lives under /admin/notifications, customer inbox under /notifications. */
export type InboxScope = 'admin' | 'customer'
const base = (scope: InboxScope) => (scope === 'admin' ? '/admin/notifications' : '/notifications')

export const notificationsApi = {
  list: async (scope: InboxScope, query: NotificationListQuery) => {
    const res = await http.get<ApiSuccess<NotificationInbox>>(base(scope), { params: query })
    return { ...res.data.data, meta: res.data.meta ?? { page: 1, limit: 20, total: res.data.data.items.length, totalPages: 1 } }
  },
  markRead: (scope: InboxScope, id: number) => sendData<Notification>('patch', `${base(scope)}/${id}/read`),
  markAllRead: (scope: InboxScope, category?: NotificationCategory) =>
    sendData<ReadAllResult>('patch', `${base(scope)}/read-all`, category ? { category } : {}),
  send: (body: AdminSendPayload) => sendData<AdminSendResult>('post', '/admin/notifications/send', body),
  getPreferences: () => getData<NotificationPreference>('/notifications/preferences'),
  updatePreferences: (body: Pick<NotificationPreference, 'daysBefore' | 'isEnabled' | 'alertOnPriceHike'>) =>
    sendData<NotificationPreference>('put', '/notifications/preferences', body),
  upcomingPreview: () => getData<UpcomingPreview>('/notifications/upcoming-preview'),
}
