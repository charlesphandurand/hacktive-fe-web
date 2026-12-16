import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { useDraft } from './useDraft'

describe('useDraft', () => {
  beforeEach(() => {
    sessionStorage.clear()
  })

  it('memakai nilai awal lalu menyimpannya ke sessionStorage dengan prefix draft:', () => {
    // Arrange
    const initial = { search: '', status: 'ACTIVE' }

    // Act
    const { result } = renderHook(() => useDraft('billers.filter', initial))

    // Assert
    expect(result.current[0]).toEqual(initial)
    expect(JSON.parse(sessionStorage.getItem('draft:billers.filter')!)).toEqual(initial)
  })

  it('memulihkan draft yang sudah tersimpan', () => {
    // Arrange
    sessionStorage.setItem('draft:retry.search', JSON.stringify('PLN-001'))

    // Act
    const { result } = renderHook(() => useDraft('retry.search', ''))

    // Assert
    expect(result.current[0]).toBe('PLN-001')
  })

  it('setter memperbarui state dan sessionStorage', () => {
    // Arrange
    const { result } = renderHook(() => useDraft('batch.range', 'hari-ini'))

    // Act
    act(() => result.current[1]('7-hari'))

    // Assert
    expect(result.current[0]).toBe('7-hari')
    expect(sessionStorage.getItem('draft:batch.range')).toBe('"7-hari"')
  })

  it('draft rusak (bukan JSON) jatuh ke nilai awal dari fungsi', () => {
    // Arrange
    sessionStorage.setItem('draft:form', '{rusak')

    // Act
    const { result } = renderHook(() => useDraft('form', () => ({ amount: '2500.00' })))

    // Assert
    expect(result.current[0]).toEqual({ amount: '2500.00' })
  })

  it('key null tidak menyimpan apa pun', () => {
    // Arrange
    const { result } = renderHook(() => useDraft<string>(null, 'awal'))

    // Act
    act(() => result.current[1]('baru'))

    // Assert
    expect(result.current[0]).toBe('baru')
    expect(sessionStorage.length).toBe(0)
  })

  it('clear mengembalikan nilai awal', () => {
    // Arrange
    const { result } = renderHook(() => useDraft('incident.note', ''))
    act(() => result.current[1]('catatan sementara'))

    // Act
    act(() => result.current[2]())

    // Assert
    expect(result.current[0]).toBe('')
    expect(sessionStorage.getItem('draft:incident.note')).not.toBe('"catatan sementara"')
  })
})
