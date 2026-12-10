import { getData, sendData } from '../lib/axios'
import type { AdminLoginResult, CustomerLoginResult, MeResult } from '../types/feature.types'
import type { AdminLoginInput, CustomerLoginInput } from './auth.schema'

const deviceInfo = () => `web:${navigator.userAgent}`.slice(0, 150)

export const authApi = {
  adminLogin: (body: AdminLoginInput) => sendData<AdminLoginResult>('post', '/auth/admin/login', { ...body, deviceInfo: deviceInfo() }),
  customerLogin: (body: CustomerLoginInput) => sendData<CustomerLoginResult>('post', '/auth/customer/login', { ...body, deviceInfo: deviceInfo() }),
  logout: (refreshToken: string) => sendData<{ revoked: boolean }>('post', '/auth/logout', { refreshToken }),
  me: () => getData<MeResult>('/auth/me'),
}
