import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { useAuthStore } from '../stores/useAuthStore'
import type { ApiSuccess } from '../types/api.types'
import type { TokenPair } from '../types/feature.types'
import { API_BASE_URL } from './constants'
import { toApiError } from './errors'

export const http = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20000,
  withCredentials: true, // send/receive the httpOnly refresh cookie (scoped to /auth by the BE)
  headers: { 'Content-Type': 'application/json' },
})

/** One in-flight refresh shared by every 401'd request (refresh-token rotation is single-use). */
let refreshPromise: Promise<string> | null = null

function sharedRefresh(): Promise<string> {
  refreshPromise ??= refreshAccessToken().finally(() => {
    refreshPromise = null
  })
  return refreshPromise
}

/** Only 401/403 from /auth/refresh means the session is gone. 429, 5xx and network errors are transient: keep the session. */
function isSessionDead(err: unknown): boolean {
  const status = axios.isAxiosError(err) ? err.response?.status : undefined
  return status === 401 || status === 403
}

function endSession(): void {
  useAuthStore.getState().clear()
  if (!window.location.pathname.startsWith('/login')) window.location.assign('/login?expired=1')
}

// Request: attach Bearer token. After a reload the access token (memory only) is gone:
// refresh from the cookie first so the first requests do not all bounce with 401.
http.interceptors.request.use(async (config) => {
  const { accessToken, admin } = useAuthStore.getState()
  const isAuthCall = AUTH_PATHS.some((p) => config.url?.includes(p))
  let token = accessToken
  if (!token && admin && !isAuthCall) {
    try {
      token = await sharedRefresh()
    } catch (err) {
      if (isSessionDead(err)) endSession()
      throw err // request is not sent; the widget shows the refresh error (e.g. 429) instead of a fake 401
    }
  }
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

async function refreshAccessToken(): Promise<string> {
  // Plain axios (not `http`) so this call never re-enters the interceptor; the refresh token rides in the httpOnly cookie
  const res = await axios.post<ApiSuccess<TokenPair>>(`${API_BASE_URL}/auth/refresh`, {}, { withCredentials: true })
  useAuthStore.getState().setAccessToken(res.data.data.accessToken)
  return res.data.data.accessToken
}

type RetriableConfig = InternalAxiosRequestConfig & { _retry?: boolean }

const AUTH_PATHS = ['/auth/admin/login', '/auth/customer/login', '/auth/refresh', '/auth/logout']

// Response: silent refresh on 401, then map to structured ApiError
http.interceptors.response.use(
  (res) => res,
  async (error: AxiosError) => {
    const original = error.config as RetriableConfig | undefined
    const isAuthCall = AUTH_PATHS.some((p) => original?.url?.includes(p))

    if (error.response?.status === 401 && original && !original._retry && !isAuthCall) {
      original._retry = true
      try {
        const token = await sharedRefresh()
        original.headers.Authorization = `Bearer ${token}`
        return http(original)
      } catch (refreshErr) {
        if (!isSessionDead(refreshErr)) return Promise.reject(toApiError(refreshErr))
        endSession()
      }
    }
    return Promise.reject(toApiError(error))
  },
)

/** Unwraps the success envelope `data`. `signal` = TanStack Query abort (unmount / key change) so stale responses never land. */
export async function getData<T>(url: string, params?: object, signal?: AbortSignal): Promise<T> {
  const res = await http.get<ApiSuccess<T>>(url, { params, signal })
  return res.data.data
}

/** Unwraps a paginated envelope into { items, meta }. */
export async function getPage<T>(url: string, params?: object, signal?: AbortSignal) {
  const res = await http.get<ApiSuccess<T[]>>(url, { params, signal })
  return {
    items: res.data.data,
    meta: res.data.meta ?? { page: 1, limit: res.data.data.length, total: res.data.data.length, totalPages: 1 },
  }
}

export async function sendData<T>(method: 'post' | 'put' | 'patch' | 'delete', url: string, body?: unknown): Promise<T> {
  const res = await http.request<ApiSuccess<T>>({ method, url, data: body })
  return res.data.data
}
