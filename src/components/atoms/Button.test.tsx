import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Button } from './Button'

describe('Button', () => {
  it('memanggil onClick saat diklik', async () => {
    // Arrange
    const onClick = vi.fn()
    render(<Button onClick={onClick}>Simpan</Button>)

    // Act
    await userEvent.click(screen.getByRole('button', { name: 'Simpan' }))

    // Assert
    expect(onClick).toHaveBeenCalledOnce()
  })

  it('disabled dan tidak bisa diklik saat loading', async () => {
    // Arrange
    const onClick = vi.fn()
    render(<Button loading onClick={onClick}>Simpan</Button>)
    const button = screen.getByRole('button', { name: 'Simpan' })

    // Act
    await userEvent.click(button)

    // Assert
    expect(button).toBeDisabled()
    expect(onClick).not.toHaveBeenCalled()
  })
})
