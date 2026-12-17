import { getData, sendData } from '../lib/axios'
import type { AdminLoginResult, MeResult } from '../types/feature.types'
import type { AdminLoginInput } from './auth.schema'

const deviceInfo = () => `web:${navigator.userAgent}`.slice(0, 150)

export const authApi = {
  adminLogin: (body: AdminLoginInput) => sendData<AdminLoginResult>('post', '/auth/admin/login', { ...body, deviceInfo: deviceInfo() }),
  logout: () => sendData<{ revoked: boolean }>('post', '/auth/logout', {}),
  me: (signal?: AbortSignal) => getData<MeResult>('/auth/me', undefined, signal),
}
