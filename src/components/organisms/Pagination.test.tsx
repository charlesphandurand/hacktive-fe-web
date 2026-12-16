import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Pagination } from './DataTable'

const meta = (page: number, total = 25, limit = 10) => ({ page, limit, total, totalPages: Math.ceil(total / limit) })

describe('Pagination', () => {
  it('menampilkan ringkasan rentang data dengan noun', () => {
    // Arrange
    const props = { meta: meta(2), onPageChange: vi.fn(), noun: 'transaksi' }

    // Act
    render(<Pagination {...props} />)

    // Assert
    expect(screen.getByText('11–20 dari 25 transaksi')).toBeInTheDocument()
  })

  it('ringkasan 0–0 dan noun bawaan "data" saat kosong', () => {
    // Arrange
    const props = { meta: { page: 1, limit: 10, total: 0, totalPages: 0 }, onPageChange: vi.fn() }

    // Act
    render(<Pagination {...props} />)

    // Assert
    expect(screen.getByText('0–0 dari 0 data')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Halaman berikutnya' })).toBeDisabled()
  })

  it('tombol sebelumnya nonaktif di halaman pertama, berikutnya aktif', () => {
    // Arrange
    const props = { meta: meta(1), onPageChange: vi.fn() }

    // Act
    render(<Pagination {...props} />)

    // Assert
    expect(screen.getByRole('button', { name: 'Halaman sebelumnya' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Halaman berikutnya' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Halaman 1' })).toHaveAttribute('aria-current', 'page')
  })

  it('tombol berikutnya nonaktif di halaman terakhir', () => {
    // Arrange
    const props = { meta: meta(3), onPageChange: vi.fn() }

    // Act
    render(<Pagination {...props} />)

    // Assert
    expect(screen.getByRole('button', { name: 'Halaman berikutnya' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Halaman sebelumnya' })).toBeEnabled()
  })

  it('klik nomor halaman dan panah memanggil onPageChange', async () => {
    // Arrange
    const onPageChange = vi.fn()
    render(<Pagination meta={meta(2)} onPageChange={onPageChange} />)

    // Act
    await userEvent.click(screen.getByRole('button', { name: 'Halaman 3' }))
    await userEvent.click(screen.getByRole('button', { name: 'Halaman sebelumnya' }))
    await userEvent.click(screen.getByRole('button', { name: 'Halaman berikutnya' }))

    // Assert
    expect(onPageChange.mock.calls).toEqual([[3], [1], [3]])
  })

  it('banyak halaman diringkas dengan elipsis (7 slot desktop)', () => {
    // Arrange
    const props = { meta: meta(1, 200), onPageChange: vi.fn() }

    // Act
    render(<Pagination {...props} />)

    // Assert
    const pages = screen.getAllByRole('button', { name: /^Halaman \d+$/ }).map((b) => b.textContent)
    expect(pages).toEqual(['1', '2', '3', '4', '5', '20'])
    expect(screen.getByText('…')).toBeInTheDocument()
  })

  it('Select "per halaman" memanggil onLimitChange dengan angka', async () => {
    // Arrange
    const onLimitChange = vi.fn()
    render(<Pagination meta={meta(1)} onPageChange={vi.fn()} onLimitChange={onLimitChange} />)

    // Act
    await userEvent.click(screen.getByRole('combobox', { name: 'Jumlah baris per halaman' }))
    await userEvent.click(screen.getByRole('option', { name: '20' }))

    // Assert
    expect(onLimitChange).toHaveBeenCalledWith(20)
    expect(screen.getByText('per halaman')).toBeInTheDocument()
  })

  it('tanpa onLimitChange tidak ada pilihan ukuran halaman', () => {
    // Arrange
    const props = { meta: meta(1), onPageChange: vi.fn() }

    // Act
    render(<Pagination {...props} />)

    // Assert
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
  })
})
