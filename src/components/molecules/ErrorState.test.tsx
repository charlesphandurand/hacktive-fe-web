import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../lib/errors'
import { ErrorState } from './Feedback'

describe('ErrorState', () => {
  it('menampilkan copy ramah + kode + requestId, bukan pesan mentah BE', () => {
    // Arrange
    const error = new ApiError(404, 'BILLER_NOT_FOUND', 'Biller with id 9 not found', [], 'req-42')

    // Act
    render(<ErrorState error={error} />)

    // Assert
    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent('Biller tidak ditemukan')
    expect(alert).toHaveTextContent('Mungkin sudah dihapus. Muat ulang daftar biller.')
    expect(alert).toHaveTextContent('BILLER_NOT_FOUND · ref req-42')
    expect(alert).not.toHaveTextContent('Biller with id 9 not found')
  })

  it('tombol "Coba Lagi" memanggil onRetry', async () => {
    // Arrange
    const onRetry = vi.fn()
    render(<ErrorState error={new ApiError(500, 'INTERNAL', 'boom')} onRetry={onRetry} />)

    // Act
    await userEvent.click(screen.getByRole('button', { name: 'Coba Lagi' }))

    // Assert
    expect(onRetry).toHaveBeenCalledOnce()
    expect(screen.getByRole('alert')).toHaveTextContent('Terjadi gangguan di server')
  })

  it('tanpa onRetry tidak ada tombol', () => {
    // Arrange
    const error = new Error('x')

    // Act
    render(<ErrorState error={error} />)

    // Assert
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('CLIENT_ERROR')
  })
})
