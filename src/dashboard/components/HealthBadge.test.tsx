import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { BillerHealthLevel } from '../dashboard.types'
import { HealthBadge } from './HealthBits'

describe('HealthBadge', () => {
  it.each<[BillerHealthLevel, string]>([
    ['NORMAL', 'Normal'],
    ['WASPADA', 'Waspada'],
    ['DEGRADED', 'Degraded'],
    ['MAINTENANCE', 'Maintenance'],
    ['INACTIVE', 'Nonaktif'],
  ])('level %s tampil sebagai "%s"', (value, label) => {
    // Arrange
    const props = { value }

    // Act
    render(<HealthBadge {...props} />)

    // Assert
    expect(screen.getByText(label)).toBeInTheDocument()
  })
})
