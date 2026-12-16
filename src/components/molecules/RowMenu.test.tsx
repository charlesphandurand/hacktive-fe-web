import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { RowMenu } from './Menu'

describe('RowMenu', () => {
  it('membuka menu, memilih item, lalu menutup', async () => {
    // Arrange
    const onSelect = vi.fn()
    render(<RowMenu label="Aksi biller" items={[{ label: 'Ubah', onSelect }]} />)

    // Act
    await userEvent.click(screen.getByRole('button', { name: 'Aksi biller' }))
    await userEvent.click(screen.getByRole('menuitem', { name: 'Ubah' }))

    // Assert
    expect(onSelect).toHaveBeenCalledOnce()
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('menutup menu dengan Escape', async () => {
    // Arrange
    render(<RowMenu label="Aksi biller" items={[{ label: 'Ubah', onSelect: vi.fn() }]} />)
    await userEvent.click(screen.getByRole('button', { name: 'Aksi biller' }))

    // Act
    await userEvent.keyboard('{Escape}')

    // Assert
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('tidak merender apa pun bila items kosong (aksi disembunyikan per peran)', () => {
    // Arrange
    const props = { label: 'Aksi biller', items: [] }

    // Act
    const { container } = render(<RowMenu {...props} />)

    // Assert
    expect(container).toBeEmptyDOMElement()
  })
})
