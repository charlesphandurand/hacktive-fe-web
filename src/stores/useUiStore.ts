import { create } from 'zustand'
import { immer } from 'zustand/middleware/immer'

export type ToastTone = 'success' | 'error' | 'info'

export interface Toast {
  id: number
  tone: ToastTone
  title: string
  message?: string
  requestId?: string
}

const SIDEBAR_KEY = 'subsync-sidebar'

interface UiState {
  /** Desktop (lg+) sidebar; shown by default, remembered per browser. */
  sidebarOpen: boolean
  toggleSidebar: () => void
  mobileNavOpen: boolean
  setMobileNavOpen: (open: boolean) => void
  toasts: Toast[]
  pushToast: (t: Omit<Toast, 'id'>) => void
  dismissToast: (id: number) => void
}

let nextId = 1

export const useUiStore = create<UiState>()(
  immer((set, get) => ({
    sidebarOpen: localStorage.getItem(SIDEBAR_KEY) !== 'hidden',
    toggleSidebar: () => {
      set((s) => {
        s.sidebarOpen = !s.sidebarOpen
      })
      localStorage.setItem(SIDEBAR_KEY, get().sidebarOpen ? 'shown' : 'hidden')
    },
    mobileNavOpen: false,
    setMobileNavOpen: (open) =>
      set((s) => {
        s.mobileNavOpen = open
      }),
    toasts: [],
    pushToast: (t) => {
      const id = nextId++
      set((s) => {
        s.toasts.push({ ...t, id })
        // Keep at most 4 toasts on screen.
        if (s.toasts.length > 4) s.toasts.shift()
      })
      setTimeout(() => get().dismissToast(id), t.tone === 'error' ? 8000 : 4500)
    },
    dismissToast: (id) =>
      set((s) => {
        const i = s.toasts.findIndex((x) => x.id === id)
        if (i >= 0) s.toasts.splice(i, 1)
      }),
  })),
)

/** Shortcut for success toasts from mutations. */
export function toastSuccess(title: string, message?: string) {
  useUiStore.getState().pushToast({ tone: 'success', title, message })
}
