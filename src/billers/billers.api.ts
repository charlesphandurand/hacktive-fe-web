import { getPage, sendData } from '../lib/axios'
import type { AdminBiller, BillerStatus } from '../types/database.types'
import type { BillerListQuery, BillerUpsertPayload } from '../types/feature.types'

export const billersApi = {
  list: (q: BillerListQuery) => getPage<AdminBiller>('/admin/billers', q),
  create: (body: BillerUpsertPayload) => sendData<AdminBiller>('post', '/admin/billers', body),
  update: (id: number, body: Partial<BillerUpsertPayload>) => sendData<AdminBiller>('put', `/admin/billers/${id}`, body),
  setStatus: (id: number, status: BillerStatus) => sendData<AdminBiller>('patch', `/admin/billers/${id}/status`, { status }),
  remove: (id: number) => sendData<AdminBiller>('delete', `/admin/billers/${id}`),
}
