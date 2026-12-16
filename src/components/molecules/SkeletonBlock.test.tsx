import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { SkeletonBlock } from './Feedback'

describe('SkeletonBlock', () => {
  it('mengumumkan status "Memuat data" dengan 4 baris bawaan', () => {
    // Arrange
    const props = {}

    // Act
    render(<SkeletonBlock {...props} />)

    // Assert
    const status = screen.getByRole('status', { name: 'Memuat data' })
    expect(status.children).toHaveLength(4)
  })

  it('jumlah baris mengikuti prop rows', () => {
    // Arrange
    const props = { rows: 2 }

    // Act
    render(<SkeletonBlock {...props} />)

    // Assert
    expect(screen.getByRole('status').children).toHaveLength(2)
  })
})
