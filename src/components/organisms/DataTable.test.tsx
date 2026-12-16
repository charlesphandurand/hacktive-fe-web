import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { DataTable, type Column } from './DataTable'

type Row = { id: number; name: string }
const columns: Column<Row>[] = [{ key: 'name', header: 'Nama', cell: (r) => r.name, sortValue: (r) => r.name }]
const base = { columns, rowKey: (r: Row) => r.id }

describe('DataTable', () => {
  it('state loading: menampilkan skeleton', () => {
    // Arrange
    const props = { ...base, rows: undefined, isLoading: true }

    // Act
    render(<DataTable {...props} />)

    // Assert
    expect(screen.getByRole('status', { name: 'Memuat data' })).toBeInTheDocument()
  })

  it('state empty: menampilkan judul kosong', () => {
    // Arrange
    const props = { ...base, rows: [], empty: { title: 'Belum ada biller' } }

    // Act
    render(<DataTable {...props} />)

    // Assert
    expect(screen.getByText('Belum ada biller')).toBeInTheDocument()
  })

  it('state error: tombol Coba Lagi memanggil onRetry', async () => {
    // Arrange
    const onRetry = vi.fn()
    render(<DataTable {...base} rows={undefined} error={new Error('x')} onRetry={onRetry} />)

    // Act
    await userEvent.click(within(screen.getByRole('alert')).getByRole('button', { name: /Coba Lagi/ }))

    // Assert
    expect(onRetry).toHaveBeenCalledOnce()
  })

  it('state success: sort kolom saat header diklik', async () => {
    // Arrange
    const rows = [
      { id: 1, name: 'Beta' },
      { id: 2, name: 'Alpha' },
    ]
    render(<DataTable {...base} rows={rows} />)
    const table = screen.getByRole('table')

    // Act
    await userEvent.click(within(table).getByRole('button', { name: 'Nama' }))

    // Assert
    const cells = within(table).getAllByRole('cell').map((c) => c.textContent)
    expect(cells).toEqual(['Alpha', 'Beta'])
  })
})
