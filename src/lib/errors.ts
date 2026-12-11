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

/** Short, actionable copy per backend error code (Indonesian). Raw backend messages are English/technical. */
const COPY: Record<string, [title: string, hint: string]> = {
  INVALID_CREDENTIALS: ['Username atau kata sandi salah', 'Periksa lagi, lalu coba masuk ulang.'],
  ACCOUNT_SUSPENDED: ['Akun sedang dinonaktifkan', 'Hubungi SUPER_ADMIN untuk mengaktifkan akun.'],
  UNAUTHORIZED: ['Sesi Anda berakhir', 'Silakan masuk kembali.'],
  INVALID_TOKEN: ['Sesi Anda berakhir', 'Silakan masuk kembali.'],
  TOKEN_EXPIRED: ['Sesi Anda berakhir', 'Silakan masuk kembali.'],
  TOKEN_REVOKED: ['Sesi Anda berakhir', 'Silakan masuk kembali.'],
  TOKEN_NOT_FOUND: ['Sesi Anda berakhir', 'Silakan masuk kembali.'],
  FORBIDDEN: ['Aksi ini bukan untuk peran Anda', 'Minta rekan dengan peran yang sesuai untuk melakukannya.'],
  VALIDATION_ERROR: ['Data belum lengkap atau salah format', 'Perbaiki kolom yang ditandai, lalu kirim ulang.'],
  BILLER_CODE_EXISTS: ['Kode biller sudah dipakai', 'Gunakan kode biller lain.'],
  INVALID_REGEX_PATTERN: ['Pola validasi tidak valid', 'Perbaiki regex nomor pelanggan.'],
  INVALID_MONEY_VALUE: ['Nominal tidak valid', 'Isi angka dengan maksimal 2 desimal.'],
  BILLER_NOT_FOUND: ['Biller tidak ditemukan', 'Mungkin sudah dihapus. Muat ulang daftar biller.'],
  BILLER_INACTIVE: ['Biller sedang nonaktif', 'Aktifkan biller terlebih dahulu.'],
  ACCOUNT_NOT_FOUND: ['Nasabah tidak ditemukan', 'Periksa kembali CIF atau nomor rekening.'],
  MANDATE_NOT_FOUND: ['Mandat tidak ditemukan', 'Mungkin sudah dihentikan. Muat ulang halaman.'],
  NOT_FOUND: ['Data tidak ditemukan', 'Mungkin sudah dihapus. Muat ulang halaman.'],
  JOB_ALREADY_RUNNING: ['Job masih berjalan', 'Tunggu sampai selesai, lalu jalankan lagi.'],
  PARTNER_TIMEOUT: ['Mitra biller tidak merespons', 'Coba lagi beberapa menit lagi.'],
  PARTNER_CHARGE_REJECTED: ['Tagihan ditolak mitra biller', 'Cek detail transaksi sebelum retry.'],
  PARTNER_INQUIRY_REJECTED: ['Cek tagihan ditolak mitra biller', 'Cek nomor pelanggan di sisi mitra.'],
  FIXED_AMOUNT_REQUIRED: ['Nominal tetap wajib diisi', 'Biller Fixed butuh nominal lebih dari 0.'],
  BILLER_IN_MAINTENANCE: ['Biller sedang maintenance', 'Tunggu biller aktif kembali.'],
  BILLER_NOT_ACTIVE: ['Biller tidak aktif', 'Aktifkan biller sebelum retry.'],
  MAX_RETRY_EXCEEDED: ['Batas retry tercapai', 'Transaksi sudah 3x dicoba. Hubungi nasabah atau mitra.'],
  TRANSACTION_NOT_RETRYABLE: ['Transaksi tidak bisa di-retry', 'Status transaksi sudah berubah. Muat ulang antrean.'],
  TRANSACTION_IN_PROGRESS: ['Transaksi sedang diproses', 'Tunggu sebentar, lalu cek lagi.'],
  PARTNER_UNAVAILABLE: ['Mitra biller tidak tersedia', 'Coba lagi beberapa menit lagi.'],
  MANDATE_NOT_ACTIVE: ['Mandat tidak aktif', 'Mandat dijeda atau dihentikan nasabah.'],
  ACCOUNT_NOT_ELIGIBLE: ['Rekening tidak memenuhi syarat', 'Rekening nasabah tidak aktif untuk autodebet.'],
  DATE_RANGE_TOO_LONG: ['Rentang tanggal terlalu panjang', 'Pilih maksimal 366 hari.'],
  USERNAME_EXISTS: ['Username sudah dipakai', 'Gunakan username lain.'],
  EMAIL_EXISTS: ['Email sudah dipakai', 'Gunakan email lain.'],
  ADMIN_NOT_FOUND: ['Admin tidak ditemukan', 'Muat ulang daftar pengguna.'],
  CANNOT_CHANGE_OWN_ACCESS: ['Tidak bisa mengubah akses sendiri', 'Minta SUPER_ADMIN lain untuk mengubah peran atau status Anda.'],
  INVALID_CURRENT_PASSWORD: ['Kata sandi saat ini salah', 'Periksa lagi kata sandi lama Anda.'],
  NETWORK_ERROR: ['Server tidak dapat dihubungi', 'Pastikan backend menyala dan koneksi aktif.'],
}

export interface ErrorCopy {
  title: string
  hint: string
  code: string
  status: number
  requestId?: string
}

/** One place that turns any error into UI copy: what happened + what to do next. */
export function describeError(err: unknown): ErrorCopy {
  const e = toApiError(err)
  const [title, hint] =
    COPY[e.code] ??
    (e.status === 429
      ? ['Terlalu banyak percobaan', 'Tunggu sebentar, lalu coba lagi.']
      : e.status >= 500
        ? ['Terjadi gangguan di server', 'Coba lagi. Jika berulang, kirim kode ref ke tim IT.']
        : ['Permintaan tidak dapat diproses', 'Coba lagi. Jika berulang, kirim kode ref ke tim IT.'])
  return { title, hint, code: e.code, status: e.status, requestId: e.requestId }
}
