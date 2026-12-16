import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { LatencyText } from './HealthBits'

describe('LatencyText', () => {
  it('menampilkan em dash bila biller tidak live (ms null)', () => {
    // Arrange
    const props = { ms: null }

    // Act
    render(<LatencyText {...props} />)

    // Assert
    expect(screen.getByText('—')).toBeInTheDocument()
    expect(screen.queryByText(/ms$/)).not.toBeInTheDocument()
  })

  it('menampilkan latensi dengan pemisah ribuan id-ID', () => {
    // Arrange
    const props = { ms: 1250 }

    // Act
    render(<LatencyText {...props} />)

    // Assert
    expect(screen.getByText('1.250 ms')).toBeInTheDocument()
  })

  it('menerima ambang kustom tanpa mengubah teks', () => {
    // Arrange
    const props = { ms: 300, threshold: 200 }

    // Act
    render(<LatencyText {...props} />)

    // Assert
    expect(screen.getByText('300 ms')).toBeInTheDocument()
  })
})
