import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Modal } from './Overlay'

describe('Modal', () => {
  it('tidak merender apa pun saat open=false', () => {
    // Arrange
    const props = { open: false, onClose: vi.fn(), title: 'Detail' }

    // Act
    render(<Modal {...props}>Isi</Modal>)

    // Assert
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('merender judul, isi, dan footer saat open', () => {
    // Arrange
    const props = { open: true, onClose: vi.fn(), title: 'Detail', footer: <button type="button">OK</button> }

    // Act
    render(<Modal {...props}>Isi</Modal>)

    // Assert
    expect(screen.getByRole('dialog', { name: 'Detail' })).toHaveTextContent('Isi')
    expect(screen.getByRole('button', { name: 'OK' })).toBeInTheDocument()
  })

  it('memanggil onClose lewat tombol Tutup', async () => {
    // Arrange
    const onClose = vi.fn()
    render(<Modal open onClose={onClose} title="Detail">Isi</Modal>)

    // Act
    await userEvent.click(screen.getByRole('button', { name: 'Tutup' }))

    // Assert
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('memanggil onClose lewat Escape', async () => {
    // Arrange
    const onClose = vi.fn()
    render(<Modal open onClose={onClose} title="Detail">Isi</Modal>)

    // Act
    await userEvent.keyboard('{Escape}')

    // Assert
    expect(onClose).toHaveBeenCalledOnce()
  })
})
