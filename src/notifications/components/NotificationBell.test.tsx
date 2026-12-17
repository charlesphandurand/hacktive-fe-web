import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../../test/render'
import type { Notification } from '../../types/database.types'
import { notificationsApi } from '../notifications.api'
import { NotificationBell } from './NotificationBell'

vi.mock('../notifications.api', () => ({ notificationsApi: { inbox: vi.fn(), markRead: vi.fn(), markAllRead: vi.fn() } }))

const notif = (id: number, title: string, isRead: boolean): Notification => ({
  notificationId: id,
  userId: null,
  adminId: 1,
  category: 'OPERATIONS',
  eventType: 'BILLER_DEGRADED',
  title,
  body: `Isi ${title}`,
  referenceType: null,
  referenceId: null,
  metadata: null,
  channel: 'IN_APP',
  deliveryStatus: 'SENT',
  isRead,
  readAt: null,
  createdAt: new Date().toISOString(),
})

describe('NotificationBell', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(notificationsApi.inbox).mockResolvedValue({ unreadCount: 2, items: [notif(1, 'PLN degraded', false), notif(2, 'Batch selesai', true)] })
  })

  it('menampilkan jumlah belum dibaca pada tombol lonceng', async () => {
    // Arrange
    renderWithProviders(<NotificationBell />)

    // Act
    const bell = await screen.findByRole('button', { name: 'Notifikasi, 2 belum dibaca' })

    // Assert
    expect(bell).toHaveTextContent('2')
    expect(notificationsApi.inbox).toHaveBeenCalledWith(8, expect.any(AbortSignal))
  })

  it('menampilkan 99+ bila belum dibaca lebih dari 99', async () => {
    // Arrange
    vi.mocked(notificationsApi.inbox).mockResolvedValue({ unreadCount: 150, items: [] })

    // Act
    renderWithProviders(<NotificationBell />)

    // Assert
    expect(await screen.findByRole('button', { name: 'Notifikasi, 150 belum dibaca' })).toHaveTextContent('99+')
  })

  it('klik lonceng membuka daftar notifikasi', async () => {
    // Arrange
    const user = userEvent.setup()
    renderWithProviders(<NotificationBell />)
    const bell = await screen.findByRole('button', { name: /Notifikasi, 2/ })

    // Act
    await user.click(bell)

    // Assert
    const panel = screen.getByRole('dialog', { name: 'Notifikasi' })
    expect(panel).toHaveTextContent('PLN degraded')
    expect(panel).toHaveTextContent('Batch selesai')
    expect(bell).toHaveAttribute('aria-expanded', 'true')
  })

  it('Escape menutup daftar notifikasi', async () => {
    // Arrange
    const user = userEvent.setup()
    renderWithProviders(<NotificationBell />)
    await user.click(await screen.findByRole('button', { name: /Notifikasi, 2/ }))

    // Act
    await user.keyboard('{Escape}')

    // Assert
    expect(screen.queryByRole('dialog', { name: 'Notifikasi' })).not.toBeInTheDocument()
  })

  it('klik notifikasi belum dibaca memanggil markRead, yang sudah dibaca tidak', async () => {
    // Arrange
    vi.mocked(notificationsApi.markRead).mockResolvedValue(notif(1, 'PLN degraded', true))
    const user = userEvent.setup()
    renderWithProviders(<NotificationBell />)
    await user.click(await screen.findByRole('button', { name: /Notifikasi, 2/ }))

    // Act
    await user.click(screen.getByRole('button', { name: /Batch selesai/ }))
    await user.click(screen.getByRole('button', { name: /PLN degraded/ }))

    // Assert
    await waitFor(() => expect(notificationsApi.markRead).toHaveBeenCalledTimes(1))
    expect(vi.mocked(notificationsApi.markRead).mock.calls[0][0]).toBe(1)
  })

  it('Tandai semua dibaca memanggil markAllRead lalu memuat ulang inbox', async () => {
    // Arrange
    vi.mocked(notificationsApi.markAllRead).mockResolvedValue({ updatedCount: 1, unreadCount: 0 })
    const user = userEvent.setup()
    renderWithProviders(<NotificationBell />)
    await user.click(await screen.findByRole('button', { name: /Notifikasi, 2/ }))

    // Act
    await user.click(screen.getByRole('button', { name: /Tandai semua dibaca/ }))

    // Assert
    await waitFor(() => expect(notificationsApi.markAllRead).toHaveBeenCalledOnce())
    await waitFor(() => expect(notificationsApi.inbox).toHaveBeenCalledTimes(2))
  })

  it('inbox kosong menampilkan "Belum ada notifikasi." tanpa tombol tandai semua', async () => {
    // Arrange
    vi.mocked(notificationsApi.inbox).mockResolvedValue({ unreadCount: 0, items: [] })
    const user = userEvent.setup()
    renderWithProviders(<NotificationBell />)

    // Act
    await user.click(await screen.findByRole('button', { name: 'Notifikasi, 0 belum dibaca' }))

    // Assert
    expect(await screen.findByText('Belum ada notifikasi.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Tandai semua dibaca/ })).not.toBeInTheDocument()
  })
})
