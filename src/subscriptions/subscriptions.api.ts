import { getData, sendData } from '../lib/axios'
import type { BillerCategory, Mandate, MandateStatus } from '../types/database.types'
import type { MandateDetail, SubscriptionCalendar } from '../types/feature.types'

/**
 * Note: POST /subscriptions (register mandate) requires a biometric signature from the
 * wondr Mobile device key, so it is intentionally NOT exposed on web.
 */
export const subscriptionsApi = {
  list: (q: { status?: MandateStatus; category?: BillerCategory }) => getData<Mandate[]>('/subscriptions', q),
  detail: (id: number) => getData<MandateDetail>(`/subscriptions/${id}`),
  calendar: (month?: string) => getData<SubscriptionCalendar>('/subscriptions/calendar', month ? { month } : undefined),
  updateStatus: (id: number, body: { status: MandateStatus; reason?: string }) => sendData<Mandate>('patch', `/subscriptions/${id}/status`, body),
}
