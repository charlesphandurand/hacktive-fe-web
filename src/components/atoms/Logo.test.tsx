import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Logo } from './Logo'

describe('Logo', () => {
  it('menampilkan merek wondr SubSync dan subjudul', () => {
    // Arrange
    const subtitle = 'Ops Portal'

    // Act
    render(<Logo subtitle={subtitle} />)

    // Assert
    expect(screen.getByText('wondr')).toBeInTheDocument()
    expect(screen.getByText('SubSync')).toBeInTheDocument()
    expect(screen.getByText('Ops Portal')).toBeInTheDocument()
  })
})
