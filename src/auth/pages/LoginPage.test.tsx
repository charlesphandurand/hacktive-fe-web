import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../lib/errors'
import { useAuthStore } from '../../stores/useAuthStore'
import { loginAs, renderWithProviders } from '../../test/render'
import type { AdminUser } from '../../types/database.types'
import { authApi } from '../auth.api'
import LoginPage from './LoginPage'

vi.mock('../auth.api', () => ({ authApi: { adminLogin: vi.fn(), logout: vi.fn(), me: vi.fn() } }))

const admin: AdminUser = { adminId: 3, username: 'budi.biz', email: 'budi@bni.co.id', fullName: 'Budi Biz', role: 'ADMIN_BIZ', status: 'ACTIVE' }
const renderLogin = (route = '/login') => renderWithProviders(<LoginPage />, { route, path: '/login' })

describe('LoginPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useAuthStore.setState({ accessToken: null, admin: null })
    localStorage.clear()
    sessionStorage.clear()
  })

  it('validasi zod: username < 3 dan kata sandi < 8 karakter tidak memanggil API', async () => {
    // Arrange
    const user = userEvent.setup()
    renderLogin()
    const username = screen.getByLabelText('Username')

    // Act
    await user.type(username, 'ab')
    await user.type(screen.getByLabelText('Kata sandi'), 'pendek')
    await user.click(screen.getByRole('button', { name: /Masuk/ }))

    // Assert
    expect(screen.getByText('Username minimal 3 karakter')).toBeInTheDocument()
    expect(screen.getByText('Kata sandi minimal 8 karakter')).toBeInTheDocument()
    expect(username).toHaveAttribute('aria-invalid', 'true')
    expect(authApi.adminLogin).not.toHaveBeenCalled()
  })

  it('login sukses menyimpan sesi di store lalu pindah ke halaman awal peran', async () => {
    // Arrange
    vi.mocked(authApi.adminLogin).mockResolvedValue({ accessToken: 'tok-baru', expiresInSeconds: 900, actorType: 'ADMIN', admin })
    const user = userEvent.setup()
    renderLogin()

    // Act
    await user.type(screen.getByLabelText('Username'), '  budi.biz ')
    await user.type(screen.getByLabelText('Kata sandi'), 'Password123!')
    await user.click(screen.getByRole('button', { name: /Masuk/ }))

    // Assert
    expect(await screen.findByText('Halaman lain')).toBeInTheDocument()
    expect(vi.mocked(authApi.adminLogin).mock.calls[0][0]).toEqual({ username: 'budi.biz', password: 'Password123!' })
    expect(useAuthStore.getState().accessToken).toBe('tok-baru')
    expect(useAuthStore.getState().admin).toEqual(admin)
  })

  it('401 INVALID_CREDENTIALS menampilkan teks describeError, bukan pesan mentah BE', async () => {
    // Arrange
    vi.mocked(authApi.adminLogin).mockRejectedValue(new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid username or password', [], 'req-42'))
    const user = userEvent.setup()
    renderLogin()

    // Act
    await user.type(screen.getByLabelText('Username'), 'budi.biz')
    await user.type(screen.getByLabelText('Kata sandi'), 'Password123!')
    await user.click(screen.getByRole('button', { name: /Masuk/ }))

    // Assert
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Username atau kata sandi salah')
    expect(alert).toHaveTextContent('Periksa lagi, lalu coba masuk ulang.')
    expect(alert).toHaveTextContent('ref req-42')
    expect(screen.queryByText('Invalid username or password')).not.toBeInTheDocument()
    expect(useAuthStore.getState().admin).toBeNull()
  })

  it('?expired=1 menampilkan pesan sesi berakhir', () => {
    // Arrange
    const route = '/login?expired=1'

    // Act
    renderLogin(route)

    // Assert
    expect(screen.getByText('Sesi berakhir. Silakan masuk kembali.')).toBeInTheDocument()
  })

  it('tombol mata menampilkan dan menyembunyikan kata sandi', async () => {
    // Arrange
    const user = userEvent.setup()
    renderLogin()

    // Act
    await user.click(screen.getByRole('button', { name: 'Tampilkan kata sandi' }))

    // Assert
    expect(screen.getByLabelText('Kata sandi')).toHaveAttribute('type', 'text')
    expect(screen.getByRole('button', { name: 'Sembunyikan kata sandi' })).toBeInTheDocument()
  })

  it('admin yang sudah masuk langsung dialihkan dari halaman login', () => {
    // Arrange
    loginAs('ADMIN_OPS')

    // Act
    renderLogin()

    // Assert
    expect(screen.getByText('Halaman lain')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Masuk ke Ops Portal' })).not.toBeInTheDocument()
  })
})
