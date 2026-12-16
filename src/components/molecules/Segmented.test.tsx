import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Segmented } from './Form'

const options = [
  { value: 'today', label: 'Hari ini' },
  { value: '7d', label: '7 Hari' },
]

describe('Segmented', () => {
  it('menandai opsi aktif dengan aria-checked', () => {
    // Arrange
    const props = { label: 'Periode', value: '7d', onChange: vi.fn(), options }

    // Act
    render(<Segmented {...props} />)

    // Assert
    expect(screen.getByRole('radio', { name: '7 Hari' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByRole('radio', { name: 'Hari ini' })).toHaveAttribute('aria-checked', 'false')
  })

  it('memanggil onChange dengan value opsi yang diklik', async () => {
    // Arrange
    const onChange = vi.fn()
    render(<Segmented label="Periode" value="7d" onChange={onChange} options={options} />)

    // Act
    await userEvent.click(screen.getByRole('radio', { name: 'Hari ini' }))

    // Assert
    expect(onChange).toHaveBeenCalledWith('today')
  })
})
