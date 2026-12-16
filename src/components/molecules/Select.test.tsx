import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Select } from './Form'

const options = [
  { value: 'A', label: 'Alpha' },
  { value: 'B', label: 'Beta' },
]

describe('Select', () => {
  it('membuka listbox lalu memilih opsi dengan klik', async () => {
    // Arrange
    const onChange = vi.fn()
    render(<Select aria-label="Kategori" value="A" onChange={onChange} options={options} />)

    // Act
    await userEvent.click(screen.getByRole('combobox', { name: 'Kategori' }))
    await userEvent.click(screen.getByRole('option', { name: 'Beta' }))

    // Assert
    expect(onChange).toHaveBeenCalledWith('B')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('memilih opsi lewat keyboard (ArrowDown + Enter)', async () => {
    // Arrange
    const onChange = vi.fn()
    render(<Select aria-label="Kategori" value="A" onChange={onChange} options={options} />)
    screen.getByRole('combobox').focus()

    // Act
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{Enter}')

    // Assert
    expect(onChange).toHaveBeenCalledWith('B')
  })

  it('menampilkan placeholder sebagai opsi kosong', () => {
    // Arrange
    const props = { 'aria-label': 'Kategori', value: '' as const, onChange: vi.fn(), options, placeholder: 'Semua kategori' }

    // Act
    render(<Select {...props} />)

    // Assert
    expect(screen.getByRole('combobox')).toHaveTextContent('Semua kategori')
  })
})
