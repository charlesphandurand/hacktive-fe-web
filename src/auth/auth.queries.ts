import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuthStore } from '../stores/useAuthStore'
import { authApi } from './auth.api'

export const authKeys = { me: ['auth', 'me'] as const }

export function useAdminLogin() {
  const setSession = useAuthStore((s) => s.setSession)
  return useMutation({
    mutationFn: authApi.adminLogin,
    meta: { silentError: true }, // shown inline on the form
    onSuccess: (r) => setSession({ accessToken: r.accessToken, admin: r.admin }),
  })
}

/** Refreshes the persisted profile (role changes / suspension are picked up here). */
export function useMe() {
  const enabled = useAuthStore((s) => Boolean(s.admin))
  const setAdmin = useAuthStore((s) => s.setAdmin)
  return useQuery({
    queryKey: authKeys.me,
    enabled,
    queryFn: async ({ signal }) => {
      const me = await authApi.me(signal)
      if (me.actorType === 'ADMIN') setAdmin(me.admin)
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
      // Best effort: server revokes the cookie's session; local session is cleared even if this fails
      await authApi.logout().catch(() => undefined)
    },
    onSettled: () => {
      useAuthStore.getState().clear()
      qc.clear()
    },
  })
}
