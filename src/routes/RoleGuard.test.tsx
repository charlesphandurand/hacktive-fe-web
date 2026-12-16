import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import type { AdminRole } from '../types/database.types'
import { useAuthStore } from '../stores/useAuthStore'
import { RoleGuard } from './guards'

const loginAs = (role: AdminRole) =>
  useAuthStore.setState({ admin: { adminId: 1, username: 'u', email: 'u@x.id', fullName: 'U', role, status: 'ACTIVE' } })

describe('RoleGuard', () => {
  beforeEach(() => useAuthStore.setState({ admin: null, accessToken: null }))

  it('menolak ADMIN_OPS untuk billers:write', () => {
    // Arrange
    loginAs('ADMIN_OPS')

    // Act
    render(<RoleGuard permission="billers:write">Form biller</RoleGuard>)

    // Assert
    expect(screen.getByText('Halaman ini bukan untuk peran Anda')).toBeInTheDocument()
    expect(screen.queryByText('Form biller')).not.toBeInTheDocument()
  })

  it.each<AdminRole>(['ADMIN_BIZ', 'SUPER_ADMIN'])('mengizinkan %s untuk billers:write', (role) => {
    // Arrange
    loginAs(role)

    // Act
    render(<RoleGuard permission="billers:write">Form biller</RoleGuard>)

    // Assert
    expect(screen.getByText('Form biller')).toBeInTheDocument()
  })
})
