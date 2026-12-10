import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuthStore } from '../stores/useAuthStore'
import { authApi } from './auth.api'

export const authKeys = { me: ['auth', 'me'] as const }

export function useAdminLogin() {
  const setSession = useAuthStore((s) => s.setSession)
  return useMutation({
    mutationFn: authApi.adminLogin,
    meta: { silentError: true }, // shown inline on the form
    onSuccess: (r) => setSession({ accessToken: r.accessToken, refreshToken: r.refreshToken, actorType: 'ADMIN', admin: r.admin }),
  })
}

export function useCustomerLogin() {
  const setSession = useAuthStore((s) => s.setSession)
  return useMutation({
    mutationFn: authApi.customerLogin,
    meta: { silentError: true },
    onSuccess: (r) => setSession({ accessToken: r.accessToken, refreshToken: r.refreshToken, actorType: 'CUSTOMER', user: r.user }),
  })
}

/** Refreshes the persisted profile (role changes / suspension are picked up here). */
export function useMe() {
  const enabled = useAuthStore((s) => Boolean(s.accessToken))
  const setProfile = useAuthStore((s) => s.setProfile)
  return useQuery({
    queryKey: authKeys.me,
    enabled,
    queryFn: async () => {
      const me = await authApi.me()
      setProfile(me.actorType === 'ADMIN' ? { admin: me.admin } : { user: me.user })
      return me
    },
    staleTime: 5 * 60_000,
  })
}

export function useLogout() {
  const qc = useQueryClient()
  return useMutation({
    meta: { silentError: true },
    mutationFn: async () => {
      const rt = useAuthStore.getState().refreshToken
      // Best effort: local session is cleared even if the server call fails
      if (rt) await authApi.logout(rt).catch(() => undefined)
    },
    onSettled: () => {
      useAuthStore.getState().clear()
      qc.clear()
    },
  })
}
