import { render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { RecoveryBadge } from './HealthBits'

describe('RecoveryBadge', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-16T03:00:00Z')) // 10.00 WIB
  })
  afterEach(() => vi.useRealTimers())

  it('tidak merender apa pun bila biller tidak sedang pulih', () => {
    // Arrange
    const biller = { isRecovering: false, consecutiveSuccesses: 0, lastSuccessAt: null }

    // Act
    const { container } = render(<RecoveryBadge biller={biller} />)

    // Assert
    expect(container).toBeEmptyDOMElement()
  })

  it('menampilkan jumlah sukses beruntun dan waktu sukses terakhir', () => {
    // Arrange
    const biller = { isRecovering: true, consecutiveSuccesses: 12, lastSuccessAt: '2026-12-16T02:55:00Z' }

    // Act
    render(<RecoveryBadge biller={biller} />)

    // Assert
    expect(screen.getByText('Terakhir sukses 5 menit lalu (12 sukses beruntun)')).toBeInTheDocument()
    expect(screen.getByTitle('Terakhir sukses 09.55 WIB')).toBeInTheDocument()
  })

  it('menampilkan "Mulai pulih" bila belum ada waktu sukses terakhir', () => {
    // Arrange
    const biller = { isRecovering: true, consecutiveSuccesses: 3, lastSuccessAt: null }

    // Act
    render(<RecoveryBadge biller={biller} />)

    // Assert
    expect(screen.getByText('Mulai pulih (3 sukses beruntun)')).toBeInTheDocument()
  })
})
