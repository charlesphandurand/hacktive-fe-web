import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SearchInput } from './Form'

describe('SearchInput', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('tidak memanggil onSearch saat mount', () => {
    // Arrange
    const onSearch = vi.fn()

    // Act
    render(<SearchInput onSearch={onSearch} defaultValue="awal" />)
    act(() => vi.advanceTimersByTime(500))

    // Assert
    expect(onSearch).not.toHaveBeenCalled()
  })

  it('mengirim nilai yang sudah di-trim 300 ms setelah berhenti mengetik', () => {
    // Arrange
    const onSearch = vi.fn()
    render(<SearchInput onSearch={onSearch} label="Cari biller" />)

    // Act
    fireEvent.change(screen.getByRole('searchbox', { name: 'Cari biller' }), { target: { value: '  pln  ' } })
    act(() => vi.advanceTimersByTime(299))
    const beforeDebounce = onSearch.mock.calls.length
    act(() => vi.advanceTimersByTime(1))

    // Assert
    expect(beforeDebounce).toBe(0)
    expect(onSearch).toHaveBeenCalledExactlyOnceWith('pln')
  })
})
