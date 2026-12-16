import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { StatusBadge } from './Badge'

describe('StatusBadge', () => {
  it.each([
    ['ACTIVE', 'Aktif'],
    ['MAINTENANCE', 'Maintenance'],
    ['FAILED', 'Gagal'],
    ['RETRY_QUEUE', 'Retry Queue'],
  ])('menampilkan label Indonesia untuk %s', (status, label) => {
    // Arrange
    const props = { status }

    // Act
    render(<StatusBadge {...props} />)

    // Assert
    expect(screen.getByText(label)).toBeInTheDocument()
  })

  it('menampilkan status mentah bila tidak dikenal', () => {
    // Arrange
    const props = { status: 'UNKNOWN_X' }

    // Act
    render(<StatusBadge {...props} />)

    // Assert
    expect(screen.getByText('UNKNOWN_X')).toBeInTheDocument()
  })
})
