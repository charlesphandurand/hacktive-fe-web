import axios, { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuthStore } from '../stores/useAuthStore'
import { getData, http } from './axios'
import { ApiError } from './errors'

const admin = { adminId: 1, username: 'u', email: 'u@x.id', fullName: 'U', role: 'ADMIN_OPS' as const, status: 'ACTIVE' as const }
const ok = (config: InternalAxiosRequestConfig, data: unknown) => ({ data: { success: true, message: 'ok', data }, status: 200, statusText: 'OK', headers: {}, config })
const fail = (config: InternalAxiosRequestConfig, status: number, code: string) => {
  const response = { data: { success: false, error: { code, message: code, details: [], requestId: 'req-1' } }, status, statusText: '', headers: {}, config }
  return new AxiosError(code, String(status), config, null, response)
}

describe('http (axios instance)', () => {
  const realAdapter = http.defaults.adapter
  let seen: (string | undefined)[]

  /** Fake transport: answers 401 to every token except `valid`. */
  const serverAccepting = (valid: string): AxiosAdapter => async (config) => {
    const auth = config.headers.Authorization as string | undefined
    seen.push(auth)
    if (auth === `Bearer ${valid}`) return ok(config, { hello: 'world' })
    throw fail(config, 401, 'TOKEN_EXPIRED')
  }

  beforeEach(() => {
    seen = []
    useAuthStore.setState({ accessToken: null, admin: null })
  })
  afterEach(() => {
    http.defaults.adapter = realAdapter
    vi.restoreAllMocks()
  })

  it('menempelkan header Authorization: Bearer <accessToken>', async () => {
    // Arrange
    useAuthStore.setState({ accessToken: 'abc', admin })
    http.defaults.adapter = serverAccepting('abc')

    // Act
    const data = await getData('/admin/billers')

    // Assert
    expect(seen).toEqual(['Bearer abc'])
    expect(data).toEqual({ hello: 'world' })
  })

  it('401: refresh token sekali lalu mengulang request dengan token baru', async () => {
    // Arrange
    useAuthStore.setState({ accessToken: 'expired', admin })
    http.defaults.adapter = serverAccepting('fresh')
    const refresh = vi.spyOn(axios, 'post').mockResolvedValue({ data: { data: { accessToken: 'fresh' } } })

    // Act
    const data = await getData('/admin/billers')

    // Assert
    expect(refresh).toHaveBeenCalledOnce()
    expect(refresh.mock.calls[0][0]).toMatch(/\/auth\/refresh$/)
    expect(seen).toEqual(['Bearer expired', 'Bearer fresh'])
    expect(useAuthStore.getState().accessToken).toBe('fresh')
    expect(data).toEqual({ hello: 'world' })
  })

  it('401 paralel: semua request berbagi satu refresh (rotasi token sekali pakai)', async () => {
    // Arrange
    useAuthStore.setState({ accessToken: 'expired', admin })
    http.defaults.adapter = serverAccepting('fresh')
    const refresh = vi.spyOn(axios, 'post').mockResolvedValue({ data: { data: { accessToken: 'fresh' } } })

    // Act
    await Promise.all([getData('/a'), getData('/b'), getData('/c')])

    // Assert
    expect(refresh).toHaveBeenCalledOnce()
  })

  it('refresh ditolak 401: sesi dihapus, redirect ke /login?expired=1, error dilempar', async () => {
    // Arrange
    useAuthStore.setState({ accessToken: 'expired', admin })
    http.defaults.adapter = serverAccepting('never')
    vi.spyOn(axios, 'post').mockRejectedValue(fail({ headers: {} } as InternalAxiosRequestConfig, 401, 'TOKEN_NOT_FOUND'))
    const assign = vi.fn()
    vi.spyOn(window, 'location', 'get').mockReturnValue({ ...window.location, pathname: '/admin/batch', assign })

    // Act
    const result = getData('/admin/billers')

    // Assert
    await expect(result).rejects.toBeInstanceOf(ApiError)
    expect(useAuthStore.getState()).toMatchObject({ accessToken: null, admin: null })
    expect(assign).toHaveBeenCalledWith('/login?expired=1')
  })

  it('refresh kena 429 setelah 401: sesi tetap, tidak redirect, error 429 dilempar', async () => {
    // Arrange
    useAuthStore.setState({ accessToken: 'expired', admin })
    http.defaults.adapter = serverAccepting('never')
    vi.spyOn(axios, 'post').mockRejectedValue(fail({ headers: {} } as InternalAxiosRequestConfig, 429, 'TOO_MANY_REQUESTS'))
    const assign = vi.fn()
    vi.spyOn(window, 'location', 'get').mockReturnValue({ ...window.location, pathname: '/admin/batch', assign })

    // Act
    const result = getData('/admin/billers')

    // Assert
    await expect(result).rejects.toMatchObject({ status: 429 })
    expect(useAuthStore.getState().admin).toEqual(admin)
    expect(assign).not.toHaveBeenCalled()
  })

  it('reload lalu refresh kena 429: sesi tetap dan request tidak dikirim tanpa token', async () => {
    // Arrange
    useAuthStore.setState({ accessToken: null, admin })
    http.defaults.adapter = serverAccepting('fresh')
    vi.spyOn(axios, 'post').mockRejectedValue(fail({ headers: {} } as InternalAxiosRequestConfig, 429, 'TOO_MANY_REQUESTS'))
    const assign = vi.fn()
    vi.spyOn(window, 'location', 'get').mockReturnValue({ ...window.location, pathname: '/admin/batch', assign })

    // Act
    const result = getData('/admin/billers')

    // Assert
    await expect(result).rejects.toMatchObject({ status: 429 })
    expect(seen).toEqual([])
    expect(useAuthStore.getState().admin).toEqual(admin)
    expect(assign).not.toHaveBeenCalled()
  })

  it('reload (token hilang dari memori): refresh dari cookie sebelum request pertama', async () => {
    // Arrange
    useAuthStore.setState({ accessToken: null, admin })
    http.defaults.adapter = serverAccepting('fresh')
    const refresh = vi.spyOn(axios, 'post').mockResolvedValue({ data: { data: { accessToken: 'fresh' } } })

    // Act
    await getData('/admin/billers')

    // Assert
    expect(refresh).toHaveBeenCalledOnce()
    expect(seen).toEqual(['Bearer fresh'])
  })

  it('401 di endpoint login tidak memicu refresh dan dipetakan ke ApiError', async () => {
    // Arrange
    http.defaults.adapter = async (config) => {
      throw fail(config, 401, 'INVALID_CREDENTIALS')
    }
    const refresh = vi.spyOn(axios, 'post')

    // Act
    const result = http.post('/auth/admin/login', {})

    // Assert
    await expect(result).rejects.toMatchObject({ status: 401, code: 'INVALID_CREDENTIALS', requestId: 'req-1' })
    expect(refresh).not.toHaveBeenCalled()
  })
})
