import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { AdminUser } from '../types/database.types'

interface Tokens {
  accessToken: string
  refreshToken: string
}

interface AuthState {
  accessToken: string | null
  refreshToken: string | null
  admin: AdminUser | null
  setSession: (s: Tokens & { admin: AdminUser }) => void
  setTokens: (t: Tokens) => void
  setAdmin: (admin: AdminUser) => void
  clear: () => void
}

const empty = { accessToken: null, refreshToken: null, admin: null }

/**
 * Session state only (client state). Persisted to localStorage so a refresh keeps the session;
 * the access token is short-lived (15m) and rotated via /auth/refresh.
 */
export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      ...empty,
      setSession: ({ accessToken, refreshToken, admin }) => set({ accessToken, refreshToken, admin }),
      setTokens: ({ accessToken, refreshToken }) => set({ accessToken, refreshToken }),
      setAdmin: (admin) => set({ admin }),
      clear: () => {
        // Drafts belong to the signed-in admin; drop them so the next admin starts clean.
        Object.keys(sessionStorage).forEach((k) => k.startsWith('draft:') && sessionStorage.removeItem(k))
        set(empty)
      },
    }),
    // v2: admin-only session shape (old customer sessions are dropped)
    { name: 'subsync-admin-auth', storage: createJSONStorage(() => localStorage) },
  ),
)
