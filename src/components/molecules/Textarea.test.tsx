import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Textarea } from './Form'

describe('Textarea', () => {
  it('menerima ketikan multi-baris', async () => {
    // Arrange
    const onChange = vi.fn()
    render(<Textarea aria-label="Catatan" onChange={onChange} />)

    // Act
    await userEvent.type(screen.getByRole('textbox', { name: 'Catatan' }), 'baris 1{Enter}baris 2')

    // Assert
    expect(screen.getByRole('textbox')).toHaveValue('baris 1\nbaris 2')
    expect(onChange).toHaveBeenCalled()
  })

  it('meneruskan atribut seperti placeholder dan maxLength', () => {
    // Arrange
    const props = { 'aria-label': 'Alasan', placeholder: 'Tulis alasan', maxLength: 200 }

    // Act
    render(<Textarea {...props} />)

    // Assert
    const area = screen.getByPlaceholderText('Tulis alasan')
    expect(area).toHaveAttribute('maxlength', '200')
  })
})
