import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { RangeCalendar } from './RangeCalendar'

const value = { fromDate: '2026-12-10', toDate: '2026-12-10' }

describe('RangeCalendar', () => {
  it('mode single: satu klik mengisi fromDate = toDate', async () => {
    // Arrange
    const onChange = vi.fn()
    render(<RangeCalendar single value={value} onChange={onChange} />)

    // Act
    await userEvent.click(screen.getByRole('button', { name: '2026-12-20' }))

    // Assert
    expect(onChange).toHaveBeenCalledWith({ fromDate: '2026-12-20', toDate: '2026-12-20' })
  })

  it('mode rentang: klik kedua yang lebih awal ditukar menjadi awal rentang', async () => {
    // Arrange
    const onChange = vi.fn()
    const { rerender } = render(<RangeCalendar value={value} onChange={onChange} />)
    await userEvent.click(screen.getByRole('button', { name: '2026-12-15' }))
    rerender(<RangeCalendar value={{ fromDate: '2026-12-15', toDate: '2026-12-15' }} onChange={onChange} />)

    // Act
    await userEvent.click(screen.getByRole('button', { name: '2026-12-05' }))

    // Assert
    expect(onChange).toHaveBeenLastCalledWith({ fromDate: '2026-12-05', toDate: '2026-12-15' })
  })

  it('menonaktifkan tanggal di luar min/max', () => {
    // Arrange
    const props = { value, onChange: vi.fn(), min: '2026-12-08', max: '2026-12-20' }

    // Act
    render(<RangeCalendar {...props} />)

    // Assert
    expect(screen.getByRole('button', { name: '2026-12-07' })).toBeDisabled()
    expect(screen.getByRole('button', { name: '2026-12-21' })).toBeDisabled()
    expect(screen.getByRole('button', { name: '2026-12-08' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Bulan sebelumnya' })).toBeDisabled()
  })
})
