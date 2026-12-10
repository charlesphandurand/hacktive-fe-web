import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { ActorType, AdminUser, User } from '../types/database.types'

interface Tokens {
  accessToken: string
  refreshToken: string
}

interface AuthState {
  accessToken: string | null
  refreshToken: string | null
  actorType: ActorType | null
  admin: AdminUser | null
  user: User | null
  setSession: (s: Tokens & { actorType: ActorType; admin?: AdminUser; user?: User }) => void
  setTokens: (t: Tokens) => void
  setProfile: (p: { admin?: AdminUser; user?: User }) => void
  clear: () => void
}

const empty = { accessToken: null, refreshToken: null, actorType: null, admin: null, user: null }

/**
 * Session state only (client state). Persisted to localStorage so a refresh keeps the session;
 * the access token is short-lived (15m) and rotated via /auth/refresh.
 */
export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      ...empty,
      setSession: ({ accessToken, refreshToken, actorType, admin, user }) =>
        set({ accessToken, refreshToken, actorType, admin: admin ?? null, user: user ?? null }),
      setTokens: ({ accessToken, refreshToken }) => set({ accessToken, refreshToken }),
      setProfile: ({ admin, user }) =>
        set((s) => ({ admin: admin ?? s.admin, user: user ?? s.user })),
      clear: () => set(empty),
    }),
    { name: 'subsync-auth', storage: createJSONStorage(() => localStorage) },
  ),
)
