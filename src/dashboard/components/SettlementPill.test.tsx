import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Settlement } from '../dashboard.types'
import { SettlementPill } from './HealthBits'

describe('SettlementPill', () => {
  it.each<[Settlement, string, string]>([
    ['NORMAL', 'Normal', 'Settlement berjalan T+0'],
    ['TERTUNDA', 'Tertunda', 'Endpoint bermasalah atau masih ada antrean Retry Queue'],
    ['DITUNDA', 'Ditunda', 'Biller tidak aktif, penagihan ditahan'],
  ])('status %s tampil sebagai "%s" dengan penjelasan di tooltip', (value, label, hint) => {
    // Arrange
    const props = { value }

    // Act
    render(<SettlementPill {...props} />)

    // Assert
    expect(screen.getByText(label)).toBeInTheDocument()
    expect(screen.getByTitle(hint)).toHaveTextContent(label)
  })
})
