import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { useAuthStore } from '../stores/useAuthStore'
import type { ApiSuccess } from '../types/api.types'
import type { TokenPair } from '../types/feature.types'
import { API_BASE_URL } from './constants'
import { toApiError } from './errors'

export const http = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20000,
  headers: { 'Content-Type': 'application/json' },
})

// Request: attach Bearer token
http.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

/** One in-flight refresh shared by every 401'd request (refresh-token rotation is single-use). */
let refreshPromise: Promise<string> | null = null

async function refreshAccessToken(): Promise<string> {
  const { refreshToken, setTokens } = useAuthStore.getState()
  if (!refreshToken) throw new Error('No refresh token')
  // Plain axios (not `http`) so this call never re-enters the interceptor
  const res = await axios.post<ApiSuccess<TokenPair>>(`${API_BASE_URL}/auth/refresh`, { refreshToken })
  setTokens({ accessToken: res.data.data.accessToken, refreshToken: res.data.data.refreshToken })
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
        refreshPromise ??= refreshAccessToken().finally(() => {
          refreshPromise = null
        })
        const token = await refreshPromise
        original.headers.Authorization = `Bearer ${token}`
        return http(original)
      } catch {
        useAuthStore.getState().clear()
        if (!window.location.pathname.startsWith('/login')) window.location.assign('/login?expired=1')
      }
    }
    return Promise.reject(toApiError(error))
  },
)

/** Unwraps the success envelope `data`. */
export async function getData<T>(url: string, params?: object): Promise<T> {
  const res = await http.get<ApiSuccess<T>>(url, { params })
  return res.data.data
}

/** Unwraps a paginated envelope into { items, meta }. */
export async function getPage<T>(url: string, params?: object) {
  const res = await http.get<ApiSuccess<T[]>>(url, { params })
  return {
    items: res.data.data,
    meta: res.data.meta ?? { page: 1, limit: res.data.data.length, total: res.data.data.length, totalPages: 1 },
  }
}

export async function sendData<T>(method: 'post' | 'put' | 'patch' | 'delete', url: string, body?: unknown): Promise<T> {
  const res = await http.request<ApiSuccess<T>>({ method, url, data: body })
  return res.data.data
}
