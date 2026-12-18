import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { authApi } from '../../auth/auth.api'
import { dashboardApi } from '../../dashboard/dashboard.api'
import type { BillerHealth } from '../../dashboard/dashboard.types'
import { notificationsApi } from '../../notifications/notifications.api'
import { useAuthStore } from '../../stores/useAuthStore'
import { useUiStore } from '../../stores/useUiStore'
import { loginAs } from '../../test/render'
import { transactionsApi } from '../../transactions/transactions.api'
import type { AdminRole } from '../../types/database.types'
import type { RetryQueueSummary } from '../../types/feature.types'
import { AppShell } from './AppShell'

vi.mock('../../auth/auth.api', () => ({ authApi: { adminLogin: vi.fn(), logout: vi.fn(), me: vi.fn() } }))
vi.mock('../../notifications/notifications.api', () => ({ notificationsApi: { inbox: vi.fn(), markRead: vi.fn(), markAllRead: vi.fn() } }))
vi.mock('../../transactions/transactions.api', () => ({ transactionsApi: { retryQueueSummary: vi.fn() } }))
vi.mock('../../dashboard/dashboard.api', () => ({ dashboardApi: { billerHealth: vi.fn() } }))

function renderShell(route = '/admin/batch') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[route]}>
        <Routes>
          <Route element={<AppShell />}>
            <Route path="/admin/*" element={<p>Isi halaman</p>} />
          </Route>
          <Route path="/login" element={<p>Halaman login</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}
const mainNav = () => screen.getByRole('navigation', { name: 'Navigasi utama' })

describe('AppShell', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useAuthStore.setState({ accessToken: null, admin: null })
    useUiStore.setState({ sidebarOpen: true, mobileNavOpen: false, toasts: [] })
    localStorage.clear()
    sessionStorage.clear()
    vi.mocked(authApi.me).mockImplementation(async () => ({ actorType: 'ADMIN', admin: useAuthStore.getState().admin! }))
    vi.mocked(authApi.logout).mockResolvedValue({ revoked: true })
    vi.mocked(notificationsApi.inbox).mockResolvedValue({ unreadCount: 0, items: [] })
    vi.mocked(transactionsApi.retryQueueSummary).mockResolvedValue({ total: 5 } as RetryQueueSummary)
    vi.mocked(dashboardApi.billerHealth).mockResolvedValue([{ health: 'DEGRADED' }, { health: 'DEGRADED' }, { health: 'NORMAL' }] as BillerHealth[])
  })

  it.each<[AdminRole, string[]]>([
    ['ADMIN_OPS', ['Batch Analytics', 'Biller & Jadwal', 'Retry Queue', 'Insiden Biller']],
    ['ADMIN_BIZ', ['Batch Analytics', 'Biller & Jadwal', 'Insiden Biller']],
    ['SUPER_ADMIN', ['Batch Analytics', 'Biller & Jadwal', 'Retry Queue', 'Insiden Biller']],
  ])('menu sidebar %s sesuai nav.ts', (role, labels) => {
    // Arrange
    loginAs(role)

    // Act
    renderShell()

    // Assert
    expect(within(mainNav()).getAllByRole('link').map((a) => a.textContent)).toEqual(labels)
  })

  it('merender halaman anak lewat Outlet dan breadcrumb menu aktif', () => {
    // Arrange
    loginAs('ADMIN_OPS')

    // Act
    renderShell('/admin/billers')

    // Assert
    expect(screen.getByText('Isi halaman')).toBeInTheDocument()
    expect(within(screen.getByRole('navigation', { name: 'Breadcrumb' })).getByText('Biller & Jadwal')).toBeInTheDocument()
  })

  it('badge Retry Queue dan Insiden Biller dari API', async () => {
    // Arrange
    loginAs('ADMIN_OPS')

    // Act
    renderShell()

    // Assert
    await waitFor(() => expect(within(mainNav()).getByRole('link', { name: /Retry Queue/ })).toHaveTextContent('Retry Queue5'))
    await waitFor(() => expect(within(mainNav()).getByRole('link', { name: /Insiden Biller/ })).toHaveTextContent('Insiden Biller2'))
  })

  it('ADMIN_BIZ tidak memanggil ringkasan retry queue (tanpa izin)', async () => {
    // Arrange
    loginAs('ADMIN_BIZ')

    // Act
    renderShell()

    // Assert
    await waitFor(() => expect(dashboardApi.billerHealth).toHaveBeenCalled())
    expect(transactionsApi.retryQueueSummary).not.toHaveBeenCalled()
  })

  it('tombol sidebar mengubah useUiStore.sidebarOpen', async () => {
    // Arrange
    loginAs('ADMIN_OPS')
    const user = userEvent.setup()
    renderShell()

    // Act
    await user.click(screen.getByRole('button', { name: 'Sembunyikan sidebar' }))

    // Assert
    expect(useUiStore.getState().sidebarOpen).toBe(false)
    expect(screen.getByRole('button', { name: 'Tampilkan sidebar' })).toHaveAttribute('aria-expanded', 'false')
  })

  it('tombol menu HP membuka drawer navigasi kedua', async () => {
    // Arrange
    loginAs('ADMIN_OPS')
    const user = userEvent.setup()
    renderShell()

    // Act
    await user.click(screen.getByRole('button', { name: 'Buka menu' }))

    // Assert
    expect(useUiStore.getState().mobileNavOpen).toBe(true)
    expect(screen.getAllByRole('navigation', { name: 'Navigasi utama' })).toHaveLength(2)
  })

  it('tombol tutup menutup drawer navigasi HP', async () => {
    // Arrange
    loginAs('ADMIN_OPS')
    const user = userEvent.setup()
    renderShell()
    await user.click(screen.getByRole('button', { name: 'Buka menu' }))

    // Act
    await user.click(screen.getByRole('button', { name: 'Tutup menu' }))

    // Assert
    expect(useUiStore.getState().mobileNavOpen).toBe(false)
    expect(screen.queryByRole('button', { name: 'Tutup menu' })).not.toBeInTheDocument()
    expect(screen.getAllByRole('navigation', { name: 'Navigasi utama' })).toHaveLength(1)
  })

  it('useMe memperbarui profil di store bila peran berubah di BE', async () => {
    // Arrange
    loginAs('ADMIN_OPS')
    const changed = { ...useAuthStore.getState().admin!, role: 'ADMIN_BIZ' as const }
    vi.mocked(authApi.me).mockResolvedValue({ actorType: 'ADMIN', admin: changed })

    // Act
    renderShell()

    // Assert
    await waitFor(() => expect(useAuthStore.getState().admin?.role).toBe('ADMIN_BIZ'))
    expect(within(mainNav()).queryByRole('link', { name: /Retry Queue/ })).not.toBeInTheDocument()
  })

  it('Keluar: konfirmasi lalu memanggil API logout, mengosongkan store, ke /login', async () => {
    // Arrange
    loginAs('ADMIN_OPS')
    sessionStorage.setItem('draft:billers', '{}')
    const user = userEvent.setup()
    renderShell()
    await user.click(screen.getByRole('button', { name: /Menu akun/ }))
    await user.click(screen.getByRole('menuitem', { name: 'Keluar' }))
    const dialog = screen.getByRole('dialog', { name: 'Keluar?' })

    // Act
    await user.click(within(dialog).getByRole('button', { name: 'Keluar' }))

    // Assert
    expect(await screen.findByText('Halaman login')).toBeInTheDocument()
    expect(authApi.logout).toHaveBeenCalledOnce()
    expect(useAuthStore.getState().admin).toBeNull()
    expect(useAuthStore.getState().accessToken).toBeNull()
    expect(sessionStorage.getItem('draft:billers')).toBeNull()
  })

  it('Keluar tetap mengosongkan sesi walau API logout gagal', async () => {
    // Arrange
    loginAs('ADMIN_OPS')
    vi.mocked(authApi.logout).mockRejectedValue(new Error('offline'))
    const user = userEvent.setup()
    renderShell()
    await user.click(screen.getByRole('button', { name: /Menu akun/ }))
    await user.click(screen.getByRole('menuitem', { name: 'Keluar' }))

    // Act
    await user.click(within(screen.getByRole('dialog', { name: 'Keluar?' })).getByRole('button', { name: 'Keluar' }))

    // Assert
    expect(await screen.findByText('Halaman login')).toBeInTheDocument()
    expect(useAuthStore.getState().admin).toBeNull()
  })

  it('Batal pada konfirmasi tidak memanggil logout', async () => {
    // Arrange
    loginAs('ADMIN_OPS')
    const user = userEvent.setup()
    renderShell()
    await user.click(screen.getByRole('button', { name: /Menu akun/ }))
    await user.click(screen.getByRole('menuitem', { name: 'Keluar' }))

    // Act
    await user.click(screen.getByRole('button', { name: 'Batal' }))

    // Assert
    expect(screen.queryByRole('dialog', { name: 'Keluar?' })).not.toBeInTheDocument()
    expect(authApi.logout).not.toHaveBeenCalled()
    expect(useAuthStore.getState().admin).not.toBeNull()
  })
})
