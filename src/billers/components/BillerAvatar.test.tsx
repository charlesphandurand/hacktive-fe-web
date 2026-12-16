import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { BillerAvatar } from './BillerAvatar'

describe('BillerAvatar', () => {
  it('menampilkan logo bila logoUrl ada', () => {
    // Arrange
    const props = { category: 'STREAMING' as const, logoUrl: 'https://cdn.test/netflix.png', size: 32 }

    // Act
    render(<BillerAvatar {...props} />)

    // Assert
    const img = screen.getByRole('presentation')
    expect(img).toHaveAttribute('src', 'https://cdn.test/netflix.png')
    expect(img).toHaveAttribute('width', '32')
  })

  it('jatuh ke ikon kategori bila logo gagal dimuat', () => {
    // Arrange
    render(<BillerAvatar category="UTILITIES" logoUrl="https://cdn.test/rusak.png" />)

    // Act
    fireEvent.error(screen.getByRole('presentation')) // userEvent tidak punya padanan untuk event error gambar

    // Assert
    expect(screen.queryByRole('presentation')).not.toBeInTheDocument()
  })

  it('tanpa logoUrl tidak merender gambar', () => {
    // Arrange
    const props = { category: 'TELCO' as const, logoUrl: null }

    // Act
    const { container } = render(<BillerAvatar {...props} />)

    // Assert
    expect(screen.queryByRole('presentation')).not.toBeInTheDocument()
    expect(container.querySelector('svg')).toBeInTheDocument()
  })
})
