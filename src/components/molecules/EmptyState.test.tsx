import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { EmptyState } from './Feedback'

describe('EmptyState', () => {
  it('menampilkan judul, pesan, dan aksi', () => {
    // Arrange
    const props = { title: 'Belum ada transaksi', message: 'Coba ubah filter tanggal.', action: <button type="button">Reset filter</button> }

    // Act
    render(<EmptyState {...props} />)

    // Assert
    expect(screen.getByText('Belum ada transaksi')).toBeInTheDocument()
    expect(screen.getByText('Coba ubah filter tanggal.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reset filter' })).toBeInTheDocument()
  })

  it('memakai ikon kustom bila diberikan', () => {
    // Arrange
    const props = { title: 'Kosong', icon: <svg aria-label="ikon kustom" /> }

    // Act
    render(<EmptyState {...props} />)

    // Assert
    expect(screen.getByLabelText('ikon kustom')).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})
