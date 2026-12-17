import { getPage, sendData } from '../lib/axios'
import type { AdminRole, AdminStatus, AdminUser } from '../types/database.types'

/** ADMIN_USERS row without PASSWORD_HASH (hacktive-be-core src/admin-users/admin-users.model.ts). */
export interface AdminUserRow extends AdminUser {
  createdAt: string
}

export interface AdminUserListQuery {
  search?: string
  role?: AdminRole
  status?: AdminStatus
  page?: number
  limit?: number
}

export interface CreateAdminUserPayload {
  username: string
  email: string
  password: string
  fullName: string
  role: AdminRole
}

export const adminUsersApi = {
  list: (q: AdminUserListQuery, signal?: AbortSignal) => getPage<AdminUserRow>('/admin/users', q, signal),
  create: (body: CreateAdminUserPayload) => sendData<AdminUserRow>('post', '/admin/users', body),
  update: (id: number, body: { fullName?: string; role?: AdminRole; status?: AdminStatus }) => sendData<AdminUserRow>('patch', `/admin/users/${id}`, body),
  updateMe: (body: { fullName?: string; email?: string }) => sendData<AdminUserRow>('patch', '/admin/users/me', body),
  changePassword: (body: { currentPassword: string; newPassword: string }) => sendData<null>('patch', '/admin/users/me/password', body),
}
