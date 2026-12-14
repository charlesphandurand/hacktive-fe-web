import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { AdminUser } from '../types/database.types'

interface AuthState {
  accessToken: string | null
  admin: AdminUser | null
  setSession: (s: { accessToken: string; admin: AdminUser }) => void
  setAccessToken: (accessToken: string) => void
  setAdmin: (admin: AdminUser) => void
  clear: () => void
}

const empty = { accessToken: null, admin: null }

/**
 * Session state only (client state).
 * - Refresh token: httpOnly cookie set by the BE (JS never sees it); its hash lives in REFRESH_TOKENS.
 * - Access token (15m): memory only; after a reload the first 401 triggers /auth/refresh.
 * - Admin profile: persisted so the shell renders immediately; /auth/me re-validates it.
 */
export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      ...empty,
      setSession: ({ accessToken, admin }) => set({ accessToken, admin }),
      setAccessToken: (accessToken) => set({ accessToken }),
      setAdmin: (admin) => set({ admin }),
      clear: () => {
        // Drafts belong to the signed-in admin; drop them so the next admin starts clean.
        Object.keys(sessionStorage).forEach((k) => k.startsWith('draft:') && sessionStorage.removeItem(k))
        set(empty)
      },
    }),
    // v2: admin-only session shape (old customer sessions are dropped)
    { name: 'subsync-admin-auth', storage: createJSONStorage(() => localStorage), partialize: (s) => ({ admin: s.admin }) },
  ),
)
