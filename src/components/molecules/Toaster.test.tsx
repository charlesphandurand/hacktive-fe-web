import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useUiStore } from '../../stores/useUiStore'
import { Toaster } from './Feedback'

const push = (t: Parameters<ReturnType<typeof useUiStore.getState>['pushToast']>[0]) => act(() => useUiStore.getState().pushToast(t))

describe('Toaster', () => {
  beforeEach(() => {
    useUiStore.setState({ toasts: [] })
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('menampilkan toast dari pushToast dengan judul, pesan, dan ref', () => {
    // Arrange
    render(<Toaster />)

    // Act
    push({ tone: 'error', title: 'Gagal menyimpan', message: 'Coba lagi.', requestId: 'req-7' })

    // Assert
    expect(screen.getByText('Gagal menyimpan')).toBeInTheDocument()
    expect(screen.getByText('Coba lagi.')).toBeInTheDocument()
    expect(screen.getByText('ref req-7')).toBeInTheDocument()
  })

  it('tombol tutup menghapus toast', async () => {
    // Arrange
    render(<Toaster />)
    push({ tone: 'success', title: 'Tersimpan' })

    // Act
    await userEvent.click(screen.getByRole('button', { name: 'Tutup notifikasi' }))

    // Assert
    expect(screen.queryByText('Tersimpan')).not.toBeInTheDocument()
  })

  it('toast sukses hilang sendiri setelah 4,5 dtk, toast error bertahan sampai 8 dtk', () => {
    // Arrange
    vi.useFakeTimers()
    render(<Toaster />)
    push({ tone: 'success', title: 'Sukses' })
    push({ tone: 'error', title: 'Error' })

    // Act
    act(() => vi.advanceTimersByTime(4500))

    // Assert
    expect(screen.queryByText('Sukses')).not.toBeInTheDocument()
    expect(screen.getByText('Error')).toBeInTheDocument()
    act(() => vi.advanceTimersByTime(3500))
    expect(screen.queryByText('Error')).not.toBeInTheDocument()
  })

  it('menyimpan paling banyak 4 toast (yang terlama dibuang)', () => {
    // Arrange
    render(<Toaster />)

    // Act
    for (const n of [1, 2, 3, 4, 5]) push({ tone: 'info', title: `Info ${n}` })

    // Assert
    expect(screen.queryByText('Info 1')).not.toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Tutup notifikasi' })).toHaveLength(4)
  })
})
