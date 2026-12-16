import { AxiosError, AxiosHeaders, type AxiosResponse } from 'axios'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { ApiError, describeError, fieldErrors, toApiError, zodFieldErrors } from './errors'

const axiosErr = (status: number, data: unknown, headers: Record<string, string> = {}) => {
  const config = { headers: new AxiosHeaders() }
  const response = { data, status, statusText: '', headers, config } as AxiosResponse
  return new AxiosError(`Request failed with status code ${status}`, String(status), config, null, response)
}
const envelope = (code: string, extra: object = {}) => ({ success: false, error: { code, message: 'raw backend message', details: [], ...extra } })

describe('errors', () => {
  it('toApiError membaca envelope error BE dari AxiosError', () => {
    // Arrange
    const err = axiosErr(409, envelope('BILLER_CODE_EXISTS', { requestId: 'req-1', details: [{ field: 'billerCode', reason: 'sudah ada' }] }))

    // Act
    const result = toApiError(err)

    // Assert
    expect(result).toBeInstanceOf(ApiError)
    expect(result).toMatchObject({ status: 409, code: 'BILLER_CODE_EXISTS', requestId: 'req-1' })
    expect(result.details).toEqual([{ field: 'billerCode', reason: 'sudah ada' }])
  })

  it('toApiError mem-parse body string JSON dan memakai header x-request-id sebagai cadangan', () => {
    // Arrange
    const err = axiosErr(400, JSON.stringify(envelope('VALIDATION_ERROR')), { 'x-request-id': 'hdr-9' })

    // Act
    const result = toApiError(err)

    // Assert
    expect(result).toMatchObject({ code: 'VALIDATION_ERROR', requestId: 'hdr-9' })
  })

  it('toApiError: tanpa response menjadi NETWORK_ERROR, body asing menjadi HTTP_<status>', () => {
    // Arrange
    const network = new AxiosError('Network Error', 'ERR_NETWORK')
    const html = axiosErr(502, '<html>Bad Gateway</html>')

    // Act
    const results = [toApiError(network), toApiError(html)]

    // Assert
    expect(results[0]).toMatchObject({ status: 0, code: 'NETWORK_ERROR' })
    expect(results[1]).toMatchObject({ status: 502, code: 'HTTP_502' })
  })

  it('toApiError: ApiError diteruskan apa adanya, Error biasa dan nilai lain dibungkus', () => {
    // Arrange
    const api = new ApiError(403, 'FORBIDDEN', 'no')

    // Act
    const results = [toApiError(api), toApiError(new Error('boom')), toApiError('string aneh')]

    // Assert
    expect(results[0]).toBe(api)
    expect(results[1]).toMatchObject({ code: 'CLIENT_ERROR', message: 'boom' })
    expect(results[2]).toMatchObject({ code: 'UNKNOWN_ERROR' })
  })

  it('describeError memakai copy per kode, bukan pesan mentah BE', () => {
    // Arrange
    const err = axiosErr(401, envelope('TOKEN_EXPIRED', { requestId: 'req-2' }))

    // Act
    const result = describeError(err)

    // Assert
    expect(result).toEqual({ title: 'Sesi Anda berakhir', hint: 'Silakan masuk kembali.', code: 'TOKEN_EXPIRED', status: 401, requestId: 'req-2' })
  })

  it('describeError: kode tak dikenal jatuh ke copy berdasarkan status', () => {
    // Arrange
    const errors = [new ApiError(429, 'RATE_LIMITED', 'x'), new ApiError(503, 'SOMETHING_NEW', 'x'), new ApiError(418, 'TEAPOT', 'x')]

    // Act
    const titles = errors.map((e) => describeError(e).title)

    // Assert
    expect(titles).toEqual(['Terlalu banyak percobaan', 'Terjadi gangguan di server', 'Permintaan tidak dapat diproses'])
  })

  it('fieldErrors memetakan details BE menjadi field -> alasan', () => {
    // Arrange
    const err = new ApiError(400, 'VALIDATION_ERROR', 'x', [{ field: 'fixedAmount', reason: 'harus > 0' }, { reason: 'tanpa field' }] as never)

    // Act
    const result = fieldErrors(err)

    // Assert
    expect(result).toEqual({ fixedAmount: 'harus > 0' })
  })

  it('zodFieldErrors mengambil isu pertama per field', () => {
    // Arrange
    const schema = z.object({ billerCode: z.string().min(3, 'Minimal 3').regex(/^[A-Z]+$/, 'Huruf kapital'), bniFee: z.string() })
    const parsed = schema.safeParse({ billerCode: 'a', bniFee: 1 })

    // Act
    const result = parsed.success ? {} : zodFieldErrors(parsed.error)

    // Assert
    expect(result.billerCode).toBe('Minimal 3')
    expect(result.bniFee).toBeTypeOf('string')
  })
})
