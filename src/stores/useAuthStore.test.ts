import { beforeEach, describe, expect, it } from 'vitest'
import type { AdminUser } from '../types/database.types'
import { useAuthStore } from './useAuthStore'

const admin: AdminUser = { adminId: 7, username: 'budi.ops', email: 'budi@bni.co.id', fullName: 'Budi Ops', role: 'ADMIN_OPS', status: 'ACTIVE' }
const persisted = () => JSON.parse(localStorage.getItem('subsync-admin-auth') ?? 'null')

describe('useAuthStore', () => {
  beforeEach(() => {
    useAuthStore.setState({ accessToken: null, admin: null })
    localStorage.clear()
    sessionStorage.clear()
  })

  it('setSession menyimpan accessToken dan admin', () => {
    // Arrange
    const { setSession } = useAuthStore.getState()

    // Act
    setSession({ accessToken: 'tok-1', admin })

    // Assert
    expect(useAuthStore.getState().accessToken).toBe('tok-1')
    expect(useAuthStore.getState().admin).toEqual(admin)
  })

  it('update lewat immer menghasilkan objek state baru (tidak memutasi state lama)', () => {
    // Arrange
    useAuthStore.getState().setSession({ accessToken: 'tok-1', admin })
    const before = useAuthStore.getState()

    // Act
    useAuthStore.getState().setAdmin({ ...admin, fullName: 'Budi Baru' })

    // Assert
    const after = useAuthStore.getState()
    expect(after).not.toBe(before)
    expect(before.admin?.fullName).toBe('Budi Ops')
    expect(after.admin?.fullName).toBe('Budi Baru')
  })

  it('setAccessToken hanya mengganti token', () => {
    // Arrange
    useAuthStore.getState().setSession({ accessToken: 'tok-1', admin })

    // Act
    useAuthStore.getState().setAccessToken('tok-2')

    // Assert
    expect(useAuthStore.getState().accessToken).toBe('tok-2')
    expect(useAuthStore.getState().admin).toEqual(admin)
  })

  it('persist hanya menyimpan admin ke localStorage, bukan accessToken', () => {
    // Arrange
    const { setSession } = useAuthStore.getState()

    // Act
    setSession({ accessToken: 'rahasia', admin })

    // Assert
    expect(persisted().state).toEqual({ admin })
    expect(localStorage.getItem('subsync-admin-auth')).not.toContain('rahasia')
  })

  it('clear mengosongkan sesi dan menghapus draft:* di sessionStorage saja', () => {
    // Arrange
    useAuthStore.getState().setSession({ accessToken: 'tok-1', admin })
    sessionStorage.setItem('draft:billers', '{"q":"pln"}')
    sessionStorage.setItem('draft:retry', '{}')
    sessionStorage.setItem('lain', 'tetap')

    // Act
    useAuthStore.getState().clear()

    // Assert
    expect(useAuthStore.getState().accessToken).toBeNull()
    expect(useAuthStore.getState().admin).toBeNull()
    expect(sessionStorage.getItem('draft:billers')).toBeNull()
    expect(sessionStorage.getItem('draft:retry')).toBeNull()
    expect(sessionStorage.getItem('lain')).toBe('tetap')
    expect(persisted().state).toEqual({ admin: null })
  })
})
