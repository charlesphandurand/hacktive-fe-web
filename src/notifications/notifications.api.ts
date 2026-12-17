import { getData, sendData } from '../lib/axios'
import type { Notification } from '../types/database.types'
import type { NotificationInbox, ReadAllResult } from '../types/feature.types'

export const notificationsApi = {
  inbox: (limit: number, signal?: AbortSignal) => getData<NotificationInbox>('/admin/notifications', { page: 1, limit }, signal),
  markRead: (id: number) => sendData<Notification>('patch', `/admin/notifications/${id}/read`),
  markAllRead: () => sendData<ReadAllResult>('patch', '/admin/notifications/read-all', {}),
}
