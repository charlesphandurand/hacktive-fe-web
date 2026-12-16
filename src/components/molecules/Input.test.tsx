import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Input } from './Form'

describe('Input', () => {
  it('meneruskan ketikan ke onChange', async () => {
    // Arrange
    const onChange = vi.fn()
    render(<Input aria-label="Nominal" onChange={onChange} />)

    // Act
    await userEvent.type(screen.getByRole('textbox', { name: 'Nominal' }), '2500')

    // Assert
    expect(onChange).toHaveBeenCalledTimes(4)
    expect(screen.getByRole('textbox')).toHaveValue('2500')
  })

  it('meneruskan atribut HTML seperti disabled dan aria-invalid', () => {
    // Arrange
    const props = { 'aria-label': 'Email', disabled: true, 'aria-invalid': true }

    // Act
    render(<Input {...props} />)

    // Assert
    const input = screen.getByRole('textbox', { name: 'Email' })
    expect(input).toBeDisabled()
    expect(input).toHaveAttribute('aria-invalid', 'true')
  })
})
