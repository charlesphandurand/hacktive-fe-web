import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuthStore } from '../../stores/useAuthStore'
import { useUiStore } from '../../stores/useUiStore'
import { loginAs, renderWithProviders } from '../../test/render'
import type { AdminRole } from '../../types/database.types'
import { adminUsersApi, type AdminUserRow } from '../admin-users.api'
import ProfilePage from './ProfilePage'

vi.mock('../admin-users.api', () => ({
  adminUsersApi: { list: vi.fn(), create: vi.fn(), update: vi.fn(), updateMe: vi.fn(), changePassword: vi.fn() },
}))

const row = (adminId: number, fullName: string, role: AdminRole): AdminUserRow => ({
  adminId,
  username: fullName.toLowerCase().replace(' ', '.'),
  email: `${adminId}@bni.co.id`,
  fullName,
  role,
  status: 'ACTIVE',
  createdAt: '2026-01-10T03:00:00.000Z',
})
const renderProfile = () => renderWithProviders(<ProfilePage />, { route: '/admin/profile', path: '/admin/profile' })

describe('ProfilePage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useAuthStore.setState({ accessToken: null, admin: null })
    useUiStore.setState({ toasts: [] })
    localStorage.clear()
    sessionStorage.clear()
    vi.mocked(adminUsersApi.list).mockResolvedValue({
      items: [row(1, 'Tester', 'SUPER_ADMIN'), row(2, 'Sari Ops', 'ADMIN_OPS')],
      meta: { page: 1, limit: 10, total: 2, totalPages: 1 },
    })
  })

  it('tombol Simpan profil nonaktif selama data belum diubah', () => {
    // Arrange
    loginAs('ADMIN_OPS')

    // Act
    renderProfile()

    // Assert
    expect(screen.getByRole('button', { name: 'Simpan profil' })).toBeDisabled()
    expect(screen.getByLabelText(/^Username/)).toBeDisabled()
  })

  it('mengubah nama lengkap memanggil updateMe dan memperbarui sesi di store', async () => {
    // Arrange
    loginAs('ADMIN_OPS')
    vi.mocked(adminUsersApi.updateMe).mockResolvedValue({ ...row(1, 'Tester Baru', 'ADMIN_OPS'), username: 'tester', email: 'tester@bni.co.id' })
    const user = userEvent.setup()
    renderProfile()
    const name = screen.getByLabelText(/^Nama lengkap/)

    // Act
    await user.clear(name)
    await user.type(name, 'Tester Baru')
    await user.click(screen.getByRole('button', { name: 'Simpan profil' }))

    // Assert
    await waitFor(() => expect(useAuthStore.getState().admin?.fullName).toBe('Tester Baru'))
    expect(vi.mocked(adminUsersApi.updateMe).mock.calls[0][0]).toEqual({ fullName: 'Tester Baru', email: 'tester@bni.co.id' })
    expect(await screen.findByText('Profil diperbarui')).toBeInTheDocument()
  })

  it('email tidak valid ditolak zod sebelum request', async () => {
    // Arrange
    loginAs('ADMIN_OPS')
    const user = userEvent.setup()
    renderProfile()
    const email = screen.getByLabelText(/^Email kantor/)

    // Act
    await user.clear(email)
    await user.type(email, 'bukan-email')
    await user.click(screen.getByRole('button', { name: 'Simpan profil' }))

    // Assert
    expect(screen.getByText('Email tidak valid')).toBeInTheDocument()
    expect(adminUsersApi.updateMe).not.toHaveBeenCalled()
  })

  it('ganti kata sandi: konfirmasi tidak sama ditolak', async () => {
    // Arrange
    loginAs('ADMIN_OPS')
    const user = userEvent.setup()
    renderProfile()

    // Act
    await user.type(screen.getByLabelText(/^Kata sandi saat ini/), 'Password123!')
    await user.type(screen.getByLabelText(/^Kata sandi baru/), 'Password456!')
    await user.type(screen.getByLabelText(/^Ulangi kata sandi baru/), 'Password789!')
    await user.click(screen.getByRole('button', { name: 'Ganti kata sandi' }))

    // Assert
    expect(screen.getByText('Konfirmasi tidak sama')).toBeInTheDocument()
    expect(adminUsersApi.changePassword).not.toHaveBeenCalled()
  })

  it('ganti kata sandi: kurang dari 8 karakter ditolak', async () => {
    // Arrange
    loginAs('ADMIN_OPS')
    const user = userEvent.setup()
    renderProfile()

    // Act
    await user.type(screen.getByLabelText(/^Kata sandi saat ini/), 'pendek')
    await user.type(screen.getByLabelText(/^Kata sandi baru/), 'pendek')
    await user.type(screen.getByLabelText(/^Ulangi kata sandi baru/), 'pendek')
    await user.click(screen.getByRole('button', { name: 'Ganti kata sandi' }))

    // Assert
    expect(screen.getAllByRole('alert').map((a) => a.textContent)).toEqual(['Minimal 8 karakter', 'Minimal 8 karakter'])
    expect(adminUsersApi.changePassword).not.toHaveBeenCalled()
  })

  it('ganti kata sandi sukses memanggil API dan mengosongkan form', async () => {
    // Arrange
    loginAs('ADMIN_BIZ')
    vi.mocked(adminUsersApi.changePassword).mockResolvedValue(null)
    const user = userEvent.setup()
    renderProfile()
    const current = screen.getByLabelText(/^Kata sandi saat ini/)

    // Act
    await user.type(current, 'Password123!')
    await user.type(screen.getByLabelText(/^Kata sandi baru/), 'Password456!')
    await user.type(screen.getByLabelText(/^Ulangi kata sandi baru/), 'Password456!')
    await user.click(screen.getByRole('button', { name: 'Ganti kata sandi' }))

    // Assert
    expect(await screen.findByText('Kata sandi diganti')).toBeInTheDocument()
    expect(vi.mocked(adminUsersApi.changePassword).mock.calls[0][0]).toEqual({ currentPassword: 'Password123!', newPassword: 'Password456!' })
    expect(current).toHaveValue('')
  })

  it.each<AdminRole>(['ADMIN_OPS', 'ADMIN_BIZ'])('%s tidak melihat kelola pengguna admin (disembunyikan)', (role) => {
    // Arrange
    loginAs(role)

    // Act
    renderProfile()

    // Assert
    expect(screen.getByText('Profil dan kata sandi')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Pengguna admin' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Tambah admin' })).not.toBeInTheDocument()
    expect(adminUsersApi.list).not.toHaveBeenCalled()
  })

  it('SUPER_ADMIN melihat daftar pengguna admin; baris sendiri tanpa menu aksi', async () => {
    // Arrange
    loginAs('SUPER_ADMIN')

    // Act
    renderProfile()

    // Assert
    expect(screen.getByRole('heading', { name: 'Pengguna admin' })).toBeInTheDocument()
    expect((await screen.findAllByText('Sari Ops')).length).toBeGreaterThan(0)
    expect(screen.getAllByText('(Anda)').length).toBeGreaterThan(0)
    expect(screen.getAllByRole('button', { name: 'Aksi untuk Sari Ops' }).length).toBeGreaterThan(0)
    expect(screen.queryByRole('button', { name: 'Aksi untuk Tester' })).not.toBeInTheDocument()
  })

  it('modal tambah admin menolak form kosong tanpa request', async () => {
    // Arrange
    loginAs('SUPER_ADMIN')
    const user = userEvent.setup()
    renderProfile()
    await user.click(screen.getByRole('button', { name: 'Tambah admin' }))
    const modal = screen.getByRole('dialog', { name: 'Tambah admin' })

    // Act
    await user.click(within(modal).getByRole('button', { name: 'Tambah admin' }))

    // Assert
    expect(within(modal).getAllByRole('alert').map((a) => a.textContent)).toContain('Pilih peran')
    expect(adminUsersApi.create).not.toHaveBeenCalled()
  })

  it('SUPER_ADMIN menambah admin lewat modal', async () => {
    // Arrange
    loginAs('SUPER_ADMIN')
    vi.mocked(adminUsersApi.create).mockResolvedValue(row(3, 'Andi Biz', 'ADMIN_BIZ'))
    const user = userEvent.setup()
    renderProfile()
    await user.click(screen.getByRole('button', { name: 'Tambah admin' }))
    const modal = screen.getByRole('dialog', { name: 'Tambah admin' })

    // Act
    await user.type(within(modal).getByLabelText(/^Username/), 'Andi.Biz')
    await user.click(within(modal).getByRole('combobox', { name: 'Peran' }))
    await user.click(screen.getByRole('option', { name: 'Admin Bisnis' }))
    await user.type(within(modal).getByLabelText(/^Nama lengkap/), 'Andi Biz')
    await user.type(within(modal).getByLabelText(/^Email kantor/), 'andi@bni.co.id')
    await user.type(within(modal).getByLabelText(/^Kata sandi awal/), 'Password123!')
    await user.click(within(modal).getByRole('button', { name: 'Tambah admin' }))

    // Assert
    await waitFor(() => expect(adminUsersApi.create).toHaveBeenCalledOnce())
    expect(vi.mocked(adminUsersApi.create).mock.calls[0][0]).toEqual({
      username: 'andi.biz',
      fullName: 'Andi Biz',
      email: 'andi@bni.co.id',
      role: 'ADMIN_BIZ',
      password: 'Password123!',
    })
    expect(await screen.findByText('Admin ditambahkan')).toBeInTheDocument()
    expect(screen.queryByRole('dialog', { name: 'Tambah admin' })).not.toBeInTheDocument()
  })

  it('SUPER_ADMIN mengubah status admin lain lewat menu aksi', async () => {
    // Arrange
    loginAs('SUPER_ADMIN')
    vi.mocked(adminUsersApi.update).mockResolvedValue({ ...row(2, 'Sari Ops', 'ADMIN_OPS'), status: 'SUSPENDED' })
    const user = userEvent.setup()
    renderProfile()
    const [actions] = await screen.findAllByRole('button', { name: 'Aksi untuk Sari Ops' })
    await user.click(actions)
    await user.click(screen.getByRole('menuitem', { name: 'Ubah peran / status' }))
    const modal = screen.getByRole('dialog', { name: 'Ubah Sari Ops' })

    // Act
    await user.click(within(modal).getByRole('combobox', { name: 'Status' }))
    await user.click(screen.getByRole('option', { name: 'Ditangguhkan' }))
    await user.click(within(modal).getByRole('button', { name: 'Simpan' }))

    // Assert
    await waitFor(() => expect(adminUsersApi.update).toHaveBeenCalledWith(2, { fullName: 'Sari Ops', role: 'ADMIN_OPS', status: 'SUSPENDED' }))
    expect(await screen.findByText('Admin diperbarui')).toBeInTheDocument()
  })
})
