import { getPage, sendData } from '../lib/axios'
import type { AdminBiller, BillerStatus } from '../types/database.types'
import type { BillerListQuery, BillerUpsertPayload } from '../types/feature.types'

export interface BillerStatusPayload {
  status: BillerStatus
  reason?: string
  note?: string
  /** ISO datetime; MAINTENANCE only. Omit = reactivate manually. */
  reactivateAt?: string
}

export const billersApi = {
  list: (q: BillerListQuery, signal?: AbortSignal) => getPage<AdminBiller>('/admin/billers', q, signal),
  create: (body: BillerUpsertPayload) => sendData<AdminBiller>('post', '/admin/billers', body),
  update: (id: number, body: Partial<BillerUpsertPayload>) => sendData<AdminBiller>('put', `/admin/billers/${id}`, body),
  setStatus: (id: number, body: BillerStatusPayload) => sendData<AdminBiller>('patch', `/admin/billers/${id}/status`, body),
  remove: (id: number) => sendData<AdminBiller>('delete', `/admin/billers/${id}`),
}
