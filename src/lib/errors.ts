import { isAxiosError } from 'axios'
import type { ZodError } from 'zod'
import type { ApiErrorBody, ErrorDetail } from '../types/api.types'

/** Structured error parsed from the backend error envelope. */
export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly details: ErrorDetail[]
  readonly requestId?: string

  constructor(status: number, code: string, message: string, details: ErrorDetail[] = [], requestId?: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
    this.requestId = requestId
  }
}

function isErrorBody(value: unknown): value is ApiErrorBody {
  return (
    typeof value === 'object' &&
    value !== null &&
    (value as ApiErrorBody).success === false &&
    typeof (value as ApiErrorBody).error?.code === 'string'
  )
}

/** Converts anything thrown by axios/app code into an ApiError. */
export function toApiError(err: unknown): ApiError {
  if (err instanceof ApiError) return err
  if (isAxiosError(err)) {
    let body: unknown = err.response?.data
    if (typeof body === 'string') {
      try {
        body = JSON.parse(body)
      } catch {
        /* non-JSON body */
      }
    }
    const status = err.response?.status ?? 0
    if (isErrorBody(body)) {
      const { code, message, details, requestId } = body.error
      return new ApiError(status, code, message, details ?? [], requestId ?? err.response?.headers?.['x-request-id'])
    }
    if (!err.response) {
      return new ApiError(0, 'NETWORK_ERROR', 'Tidak dapat terhubung ke server. Periksa koneksi atau status backend.')
    }
    return new ApiError(status, `HTTP_${status}`, err.message)
  }
  if (err instanceof Error) return new ApiError(0, 'CLIENT_ERROR', err.message)
  return new ApiError(0, 'UNKNOWN_ERROR', 'Terjadi kesalahan tak terduga')
}

/** Client-side Zod issues -> { field: message } (first issue per field). */
export function zodFieldErrors(error: ZodError): Record<string, string> {
  const out: Record<string, string> = {}
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? '_')
    out[key] ??= issue.message
  }
  return out
}

/** Field -> reason map for form error display (backend Zod `details`). */
export function fieldErrors(err: unknown): Record<string, string> {
  const out: Record<string, string> = {}
  for (const d of toApiError(err).details) if (d.field) out[d.field] = d.reason
  return out
}
