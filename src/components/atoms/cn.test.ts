import { describe, expect, it } from 'vitest'
import { cn } from './cn'

describe('cn', () => {
  it('menggabungkan class dengan spasi', () => {
    // Arrange
    const classes = ['a', 'b', 'c']

    // Act
    const result = cn(...classes)

    // Assert
    expect(result).toBe('a b c')
  })

  it('membuang nilai false, null, undefined, dan string kosong', () => {
    // Arrange
    const active = false

    // Act
    const result = cn('base', active && 'aktif', null, undefined, '', 'akhir')

    // Assert
    expect(result).toBe('base akhir')
  })

  it('tidak men-dedupe class yang bertabrakan', () => {
    // Arrange
    const classes = ['p-2', 'p-4']

    // Act
    const result = cn(...classes)

    // Assert
    expect(result).toBe('p-2 p-4')
  })
})
