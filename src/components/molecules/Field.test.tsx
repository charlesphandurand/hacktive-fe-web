import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Field, Input } from './Form'

describe('Field', () => {
  it('menghubungkan label ke kontrol lewat id', () => {
    // Arrange
    const label = 'Kode Biller'

    // Act
    render(<Field label={label}>{(id) => <Input id={id} />}</Field>)

    // Assert
    expect(screen.getByLabelText('Kode Biller')).toBeInstanceOf(HTMLInputElement)
  })

  it('menampilkan tanda wajib dan tag kolom DB', () => {
    // Arrange
    const props = { label: 'Nama', required: true, tag: 'DISPLAY_NAME' }

    // Act
    render(<Field {...props}>{(id) => <Input id={id} />}</Field>)

    // Assert
    expect(screen.getByText('*')).toBeInTheDocument()
    expect(screen.getByText('DISPLAY_NAME')).toBeInTheDocument()
  })

  it('menampilkan hint bila tidak ada error', () => {
    // Arrange
    const props = { label: 'Regex', hint: 'Contoh: ^\\d{12}$' }

    // Act
    render(<Field {...props}>{(id) => <Input id={id} />}</Field>)

    // Assert
    expect(screen.getByText('Contoh: ^\\d{12}$')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('error menggantikan hint dan diumumkan sebagai alert', () => {
    // Arrange
    const props = { label: 'Regex', hint: 'Petunjuk', error: 'Pola tidak valid' }

    // Act
    render(<Field {...props}>{(id) => <Input id={id} />}</Field>)

    // Assert
    expect(screen.getByRole('alert')).toHaveTextContent('Pola tidak valid')
    expect(screen.queryByText('Petunjuk')).not.toBeInTheDocument()
  })
})
