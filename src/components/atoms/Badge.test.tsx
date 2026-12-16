import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Badge } from './Badge'

describe('Badge', () => {
  it('menampilkan isi teks', () => {
    // Arrange
    const label = 'Baru'

    // Act
    render(<Badge tone="success">{label}</Badge>)

    // Assert
    expect(screen.getByText('Baru')).toBeInTheDocument()
  })

  it('menambahkan titik dekoratif tersembunyi saat dot aktif', () => {
    // Arrange
    const props = { dot: true, children: 'Aktif' }

    // Act
    const { container } = render(<Badge {...props} />)

    // Assert
    const badge = screen.getByText('Aktif')
    expect(badge.firstElementChild).toHaveAttribute('aria-hidden')
    expect(container.querySelectorAll('[aria-hidden]')).toHaveLength(1)
  })

  it('tanpa dot tidak ada elemen dekoratif', () => {
    // Arrange
    const props = { children: 'Netral' }

    // Act
    const { container } = render(<Badge {...props} />)

    // Assert
    expect(container.querySelector('[aria-hidden]')).toBeNull()
  })
})
