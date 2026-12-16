import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { formatIDR } from '../../lib/money'
import { KpiCard } from './Card'

describe('KpiCard', () => {
  it('menampilkan label, nilai, catatan kaki, dan ikon', () => {
    // Arrange
    const props = {
      label: 'Fee-Based Income',
      value: formatIDR('2500.00', 0),
      foot: '+12% dari kemarin',
      footTone: 'success' as const,
      icon: <svg aria-label="ikon pendapatan" />,
      color: 'lime' as const,
    }

    // Act
    render(<KpiCard {...props} />)

    // Assert
    expect(screen.getByText('Fee-Based Income')).toBeInTheDocument()
    expect(screen.getByText('Rp 2.500')).toBeInTheDocument()
    expect(screen.getByText('+12% dari kemarin')).toBeInTheDocument()
    expect(screen.getByLabelText('ikon pendapatan')).toBeInTheDocument()
  })

  it('tidak merender catatan kaki saat foot kosong', () => {
    // Arrange
    const props = { label: 'Transaksi', value: '1.204', icon: <svg aria-hidden /> }

    // Act
    const { container } = render(<KpiCard {...props} />)

    // Assert
    expect(container.querySelectorAll('p')).toHaveLength(2)
  })
})
