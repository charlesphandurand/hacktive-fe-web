import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'
import { useAuthStore } from '../stores/useAuthStore'
import { ProtectedRoute } from './guards'

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/login" element={<p>Halaman login</p>} />
        <Route element={<ProtectedRoute />}>
          <Route path="/admin/batch" element={<p>Batch Analytics</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )

describe('ProtectedRoute', () => {
  beforeEach(() => useAuthStore.setState({ admin: null, accessToken: null }))

  it('mengarahkan ke /login bila belum ada sesi', () => {
    // Arrange
    const path = '/admin/batch'

    // Act
    renderAt(path)

    // Assert
    expect(screen.getByText('Halaman login')).toBeInTheDocument()
  })

  it('menampilkan halaman bila sesi admin ada', () => {
    // Arrange
    useAuthStore.setState({ admin: { adminId: 1, username: 'u', email: 'u@x.id', fullName: 'U', role: 'ADMIN_OPS', status: 'ACTIVE' } })

    // Act
    renderAt('/admin/batch')

    // Assert
    expect(screen.getByText('Batch Analytics')).toBeInTheDocument()
  })
})
