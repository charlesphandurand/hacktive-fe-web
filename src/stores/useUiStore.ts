import { create } from 'zustand'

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

export const useUiStore = create<UiState>()((set, get) => ({
  sidebarOpen: localStorage.getItem(SIDEBAR_KEY) !== 'hidden',
  toggleSidebar: () => {
    const sidebarOpen = !get().sidebarOpen
    localStorage.setItem(SIDEBAR_KEY, sidebarOpen ? 'shown' : 'hidden')
    set({ sidebarOpen })
  },
  mobileNavOpen: false,
  setMobileNavOpen: (mobileNavOpen) => set({ mobileNavOpen }),
  toasts: [],
  pushToast: (t) => {
    const id = nextId++
    set((s) => ({ toasts: [...s.toasts.slice(-3), { ...t, id }] }))
    setTimeout(() => get().dismissToast(id), t.tone === 'error' ? 8000 : 4500)
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) })),
}))

/** Shortcut for success toasts from mutations. */
export function toastSuccess(title: string, message?: string) {
  useUiStore.getState().pushToast({ tone: 'success', title, message })
}
