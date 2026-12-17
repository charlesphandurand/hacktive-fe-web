import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuthStore } from '../stores/useAuthStore'
import { adminUsersApi, type AdminUserListQuery } from './admin-users.api'

export const adminUserKeys = {
  all: ['admin-users'] as const,
  list: (q: AdminUserListQuery) => ['admin-users', 'list', q] as const,
}

export function useAdminUsers(q: AdminUserListQuery) {
  return useQuery({ queryKey: adminUserKeys.list(q), queryFn: ({ signal }) => adminUsersApi.list(q, signal), placeholderData: keepPreviousData })
}

export function useCreateAdminUser() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: adminUsersApi.create, onSuccess: () => qc.invalidateQueries({ queryKey: adminUserKeys.all }) })
}

export function useUpdateAdminUser() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: { id: number } & Parameters<typeof adminUsersApi.update>[1]) => adminUsersApi.update(id, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminUserKeys.all }),
  })
}

/** Keeps the session's admin (header, exports' "Dicetak oleh") in sync after a profile edit. */
export function useUpdateMyProfile() {
  const qc = useQueryClient()
  const setAdmin = useAuthStore((s) => s.setAdmin)
  return useMutation({
    mutationFn: adminUsersApi.updateMe,
    onSuccess: (a) => {
      setAdmin({ adminId: a.adminId, username: a.username, email: a.email, fullName: a.fullName, role: a.role, status: a.status })
      qc.invalidateQueries({ queryKey: adminUserKeys.all })
    },
  })
}

export function useChangePassword() {
  return useMutation({ mutationFn: adminUsersApi.changePassword })
}
