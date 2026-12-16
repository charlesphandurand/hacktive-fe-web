import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Card } from './Card'

describe('Card', () => {
  it('merender anak dan meneruskan atribut HTML', () => {
    // Arrange
    const props = { role: 'region', 'aria-label': 'Ringkasan' }

    // Act
    render(
      <Card {...props}>
        <p>Isi kartu</p>
      </Card>,
    )

    // Assert
    expect(screen.getByRole('region', { name: 'Ringkasan' })).toHaveTextContent('Isi kartu')
  })
})
