/** Mirrors hacktive-be-core/lib/response.ts */
export interface PaginationMeta {
  page: number
  limit: number
  total: number
  totalPages: number
}

export interface ApiSuccess<T> {
  success: true
  message: string
  data: T
  meta?: PaginationMeta
}

export interface ErrorDetail {
  field?: string
  reason: string
}

export interface ApiErrorBody {
  success: false
  error: {
    code: string
    message: string
    details?: ErrorDetail[]
    requestId?: string
  }
}

export interface Paginated<T> {
  items: T[]
  meta: PaginationMeta
}
