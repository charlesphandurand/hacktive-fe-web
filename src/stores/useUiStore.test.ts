import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { toastSuccess, useUiStore } from './useUiStore'

describe('useUiStore', () => {
  beforeEach(() => {
    localStorage.clear()
    useUiStore.setState({ sidebarOpen: true, mobileNavOpen: false, toasts: [] })
  })
  afterEach(() => vi.useRealTimers())

  it('toggleSidebar membalik state dan mengingatnya di localStorage', () => {
    // Arrange
    const { toggleSidebar } = useUiStore.getState()

    // Act
    toggleSidebar()

    // Assert
    expect(useUiStore.getState().sidebarOpen).toBe(false)
    expect(localStorage.getItem('subsync-sidebar')).toBe('hidden')
  })

  it('toggleSidebar dua kali menampilkan sidebar lagi', () => {
    // Arrange
    const { toggleSidebar } = useUiStore.getState()

    // Act
    toggleSidebar()
    toggleSidebar()

    // Assert
    expect(useUiStore.getState().sidebarOpen).toBe(true)
    expect(localStorage.getItem('subsync-sidebar')).toBe('shown')
  })

  it('setMobileNavOpen mengubah drawer HP', () => {
    // Arrange
    const { setMobileNavOpen } = useUiStore.getState()

    // Act
    setMobileNavOpen(true)

    // Assert
    expect(useUiStore.getState().mobileNavOpen).toBe(true)
  })

  it('pushToast menyimpan maksimal 4 toast (yang terlama dibuang)', () => {
    // Arrange
    vi.useFakeTimers()
    const { pushToast } = useUiStore.getState()

    // Act
    for (const n of [1, 2, 3, 4, 5]) pushToast({ tone: 'info', title: `Toast ${n}` })

    // Assert
    expect(useUiStore.getState().toasts.map((t) => t.title)).toEqual(['Toast 2', 'Toast 3', 'Toast 4', 'Toast 5'])
  })

  it('dismissToast menghapus toast sesuai id', () => {
    // Arrange
    vi.useFakeTimers()
    useUiStore.getState().pushToast({ tone: 'info', title: 'A' })
    useUiStore.getState().pushToast({ tone: 'info', title: 'B' })
    const [first] = useUiStore.getState().toasts

    // Act
    useUiStore.getState().dismissToast(first.id)

    // Assert
    expect(useUiStore.getState().toasts.map((t) => t.title)).toEqual(['B'])
  })

  it('toast sukses hilang otomatis setelah 4,5 dtk, error masih tampil', () => {
    // Arrange
    vi.useFakeTimers()
    toastSuccess('Tersimpan')
    useUiStore.getState().pushToast({ tone: 'error', title: 'Gagal' })

    // Act
    vi.advanceTimersByTime(4500)

    // Assert
    expect(useUiStore.getState().toasts.map((t) => t.title)).toEqual(['Gagal'])
  })

  it('toast error hilang otomatis setelah 8 dtk', () => {
    // Arrange
    vi.useFakeTimers()
    useUiStore.getState().pushToast({ tone: 'error', title: 'Gagal' })

    // Act
    vi.advanceTimersByTime(8000)

    // Assert
    expect(useUiStore.getState().toasts).toEqual([])
  })
})
