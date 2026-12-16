import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CardHeader } from './Card'

describe('CardHeader', () => {
  it('menampilkan judul sebagai heading beserta subjudul dan aksi', () => {
    // Arrange
    const props = { title: 'Tren Harian', subtitle: '7 hari terakhir', action: <button type="button">Ekspor</button> }

    // Act
    render(<CardHeader {...props} />)

    // Assert
    expect(screen.getByRole('heading', { name: 'Tren Harian' })).toBeInTheDocument()
    expect(screen.getByText('7 hari terakhir')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ekspor' })).toBeInTheDocument()
  })

  it('hanya judul saat subjudul dan aksi kosong', () => {
    // Arrange
    const props = { title: 'Top 5 Biller' }

    // Act
    render(<CardHeader {...props} />)

    // Assert
    expect(screen.getByRole('heading', { name: 'Top 5 Biller' })).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})
