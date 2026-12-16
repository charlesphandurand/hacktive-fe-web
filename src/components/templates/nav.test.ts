import { describe, expect, it } from 'vitest'
import type { AdminRole } from '../../types/database.types'
import { homePath, navFor } from './nav'

describe('nav', () => {
  it.each<[AdminRole, string[]]>([
    ['ADMIN_OPS', ['Batch Analytics', 'Biller & Jadwal', 'Retry Queue', 'Insiden Biller']],
    ['ADMIN_BIZ', ['Batch Analytics', 'Biller & Jadwal', 'Insiden Biller']],
    ['SUPER_ADMIN', ['Batch Analytics', 'Biller & Jadwal', 'Retry Queue', 'Insiden Biller']],
  ])('navFor(%s) hanya berisi menu yang diizinkan', (role, labels) => {
    // Arrange
    const expected = labels

    // Act
    const items = navFor(role)

    // Assert
    expect(items.map((i) => i.label)).toEqual(expected)
  })

  it('navFor tanpa peran mengembalikan daftar kosong', () => {
    // Arrange
    const role = undefined

    // Act
    const items = navFor(role)

    // Assert
    expect(items).toEqual([])
  })

  it('homePath mengarah ke menu pertama, atau /login tanpa peran', () => {
    // Arrange
    const roles: (AdminRole | undefined)[] = ['ADMIN_BIZ', undefined]

    // Act
    const paths = roles.map((r) => homePath(r))

    // Assert
    expect(paths).toEqual(['/admin/batch', '/login'])
  })
})
