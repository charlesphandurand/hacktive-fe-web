import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { dashboardApi } from '../../dashboard/dashboard.api'
import { ApiError } from '../../lib/errors'
import { loginAs, renderWithProviders } from '../../test/render'
import type { Transaction } from '../../types/database.types'
import type { RetryQueueItem, RetryQueueSummary } from '../../types/feature.types'
import { transactionsApi } from '../transactions.api'
import RetryQueuePage from './RetryQueuePage'

vi.mock('../transactions.api', () => ({ transactionsApi: { retryQueue: vi.fn(), retryQueueSummary: vi.fn(), processRetryQueue: vi.fn(), retryOne: vi.fn() } }))
vi.mock('../../dashboard/dashboard.api', () => ({ dashboardApi: { overview: vi.fn(), billerHealth: vi.fn(), incident: vi.fn() } }))

const api = vi.mocked(transactionsApi)
const route = { route: '/admin/retry-queue', path: '/admin/retry-queue' }
const meta = (total: number) => ({ page: 1, limit: 10, total, totalPages: total ? 1 : 0 })

function makeItem(over: Partial<RetryQueueItem> = {}): RetryQueueItem {
  return {
    transactionId: 101,
    mandateId: 7,
    accountId: 3,
    accountNumber: '0123456789',
    billerId: 1,
    billerCode: 'NETFLIX',
    billerName: 'Netflix',
    category: 'STREAMING',
    customerRefNumber: 'NF-001',
    amount: '54000.00',
    feeAmount: '990.00',
    totalDebited: '54990.00',
    status: 'RETRY_QUEUE',
    responseCode: '504',
    failureReason: null,
    retryCount: 1,
    idempotencyKey: '5c2e0000000091ab',
    executedAt: '2026-12-16T00:30:00Z',
    maxRetries: 3,
    remainingRetries: 2,
    customerName: 'Andi Pratama',
    failureGroup: 'TIMEOUT',
    ...over,
  }
}

const timeoutTx = makeItem()
const referenceTx = makeItem({ transactionId: 102, billerId: 2, billerCode: 'PLN', billerName: 'PLN', category: 'UTILITIES', responseCode: '404', failureGroup: 'REFERENCE', customerName: 'Budi', retryCount: 0, remainingRetries: 3 })

const summary: RetryQueueSummary = {
  total: 2,
  byGroup: { TIMEOUT: 1, BALANCE: 0, REFERENCE: 1, OTHER: 0 },
  billers: [
    { billerId: 1, billerName: 'Netflix', count: 1 },
    { billerId: 2, billerName: 'PLN', count: 1 },
  ],
  topTimeout: { billerId: 1, billerName: 'Netflix', count: 1, since: '2026-12-16T00:00:00Z' },
}

const retried = (id: number): Transaction => ({ ...makeItem({ transactionId: id }), status: 'SUCCESS' })

describe('RetryQueuePage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-16T03:00:00Z'))
    sessionStorage.clear()
    vi.clearAllMocks()
    loginAs('ADMIN_OPS')
    api.retryQueue.mockResolvedValue({ items: [timeoutTx, referenceTx], meta: meta(2) })
    api.retryQueueSummary.mockResolvedValue(summary)
    vi.mocked(dashboardApi.billerHealth).mockResolvedValue([])
  })
  afterEach(() => vi.useRealTimers())

  it('menampilkan indikator memuat saat antrean belum datang', () => {
    // Arrange
    api.retryQueue.mockReturnValue(new Promise(() => {}))

    // Act
    renderWithProviders(<RetryQueuePage />, route)

    // Assert
    expect(screen.getByRole('status', { name: 'Memuat data' })).toBeInTheDocument()
  })

  it('menampilkan baris transaksi dengan nama tersamar dan nominal Rupiah', async () => {
    // Arrange
    renderWithProviders(<RetryQueuePage />, route)

    // Act
    const table = await screen.findByRole('table')

    // Assert
    expect(within(table).getByText('TX-20261216-000101')).toBeInTheDocument()
    expect(within(table).getByText('Andi P***')).toBeInTheDocument()
    expect(within(table).getAllByText('Rp 54.990')).toHaveLength(2)
    expect(within(table).getByText('HTTP 504 · Netflix')).toBeInTheDocument()
    expect(within(table).getByText('1 / 3')).toBeInTheDocument()
  })

  it('menampilkan empty state saat antrean kosong', async () => {
    // Arrange
    api.retryQueue.mockResolvedValue({ items: [], meta: meta(0) })

    // Act
    renderWithProviders(<RetryQueuePage />, route)

    // Assert
    expect(await screen.findByText('Retry Queue kosong')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('menampilkan error dengan kode referensi', async () => {
    // Arrange
    api.retryQueue.mockRejectedValue(new ApiError(503, 'PARTNER_UNAVAILABLE', 'down', [], 'req-777'))
    api.retryQueueSummary.mockResolvedValue({ ...summary, topTimeout: null })

    // Act
    renderWithProviders(<RetryQueuePage />, route)

    // Assert
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Mitra biller tidak tersedia')
    expect(alert).toHaveTextContent('PARTNER_UNAVAILABLE · ref req-777')
    expect(within(alert).getByRole('button', { name: 'Coba Lagi' })).toBeInTheDocument()
  })

  it('menampilkan ringkasan: jumlah per tab, tombol trigger, dan banner timeout', async () => {
    // Arrange
    renderWithProviders(<RetryQueuePage />, route)

    // Act
    const trigger = await screen.findByRole('button', { name: 'Trigger Retry Queue (2)' })

    // Assert
    expect(trigger).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Timeout biller · 1' })).toBeInTheDocument()
    expect(screen.queryByRole('radio', { name: /Lainnya/ })).not.toBeInTheDocument()
    expect(screen.getByText(/tertahan karena timeout biller Netflix/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Lihat insiden/ })).toHaveAttribute('href', '/admin/incidents?billerId=1')
  })

  it('memfilter antrean berdasarkan tab alasan kegagalan', async () => {
    // Arrange
    renderWithProviders(<RetryQueuePage />, route)
    await screen.findByRole('table')

    // Act
    await userEvent.click(screen.getByRole('radio', { name: 'Timeout biller · 1' }))

    // Assert
    await waitFor(() => expect(api.retryQueue).toHaveBeenLastCalledWith({ page: 1, limit: 10, status: 'RETRY_QUEUE', reason: 'TIMEOUT', billerId: undefined, search: undefined }, expect.any(AbortSignal)))
  })

  it('mengirim kata kunci pencarian ke API', async () => {
    // Arrange
    renderWithProviders(<RetryQueuePage />, route)
    await screen.findByRole('table')

    // Act
    await userEvent.type(screen.getByRole('searchbox', { name: 'Cari transaksi' }), 'andi')

    // Assert
    await waitFor(() => expect(api.retryQueue).toHaveBeenLastCalledWith(expect.objectContaining({ search: 'andi', page: 1 }), expect.any(AbortSignal)))
  })

  it('memfilter berdasarkan biller lewat dropdown', async () => {
    // Arrange
    renderWithProviders(<RetryQueuePage />, route)
    await screen.findByRole('table')

    // Act
    await userEvent.click(screen.getByRole('combobox', { name: 'Filter biller' }))
    await userEvent.click(screen.getByRole('option', { name: 'PLN · 1' }))

    // Assert
    await waitFor(() => expect(api.retryQueue).toHaveBeenLastCalledWith(expect.objectContaining({ billerId: 2 }), expect.any(AbortSignal)))
  })

  it('menampilkan pesan khusus saat filter tidak menemukan transaksi', async () => {
    // Arrange
    api.retryQueue.mockResolvedValue({ items: [], meta: meta(0) })

    // Act
    renderWithProviders(<RetryQueuePage />, { ...route, route: '/admin/retry-queue?billerId=2' })

    // Assert
    expect(await screen.findByText('Tidak ada transaksi yang cocok')).toBeInTheDocument()
    expect(api.retryQueue).toHaveBeenCalledWith(expect.objectContaining({ billerId: 2 }), expect.any(AbortSignal))
  })

  it('hanya menampilkan Retry Now untuk transaksi yang bisa di-retry', async () => {
    // Arrange
    renderWithProviders(<RetryQueuePage />, route)

    // Act
    const table = await screen.findByRole('table')

    // Assert
    expect(within(table).getAllByRole('button', { name: 'Retry Now' })).toHaveLength(1)
    expect(within(table).getByRole('checkbox', { name: 'Pilih TX-20261216-000101' })).toBeInTheDocument()
    expect(within(table).queryByRole('checkbox', { name: 'Pilih TX-20261216-000102' })).not.toBeInTheDocument()
  })

  it('menjalankan Retry Now per baris lalu menampilkan toast', async () => {
    // Arrange
    api.retryOne.mockResolvedValue(retried(101))
    renderWithProviders(<RetryQueuePage />, route)
    const table = await screen.findByRole('table')

    // Act
    await userEvent.click(within(table).getByRole('button', { name: 'Retry Now' }))

    // Assert
    await waitFor(() => expect(api.retryOne).toHaveBeenCalledTimes(1))
    expect(api.retryOne.mock.calls[0][0]).toBe(101)
    expect(await screen.findByText('TX #101 → SUCCESS')).toBeInTheDocument()
  })

  it('menjalankan retry massal untuk transaksi terpilih', async () => {
    // Arrange
    api.retryOne.mockResolvedValue(retried(101))
    renderWithProviders(<RetryQueuePage />, route)
    const table = await screen.findByRole('table')
    await userEvent.click(within(table).getByRole('checkbox', { name: /Pilih semua transaksi/ }))

    // Act
    await userEvent.click(screen.getByRole('button', { name: 'Retry Now (1)' }))

    // Assert
    expect(await screen.findByText('1 dari 1 transaksi sukses')).toBeInTheDocument()
    expect(api.retryOne.mock.calls[0][0]).toBe(101)
  })

  it('memproses seluruh antrean lewat Trigger Retry Queue', async () => {
    // Arrange
    api.processRetryQueue.mockResolvedValue({ processedCount: 2, succeededCount: 1, requeuedCount: 1, failedCount: 0, items: [] })
    renderWithProviders(<RetryQueuePage />, route)

    // Act
    await userEvent.click(await screen.findByRole('button', { name: 'Trigger Retry Queue (2)' }))

    // Assert
    expect(await screen.findByText('2 diproses · 1 sukses · 1 antre ulang · 0 gagal')).toBeInTheDocument()
    expect(api.processRetryQueue).toHaveBeenCalledTimes(1)
  })

  it('drawer inspect: konfirmasi retry baru aktif setelah centang audit lalu memanggil API', async () => {
    // Arrange
    api.retryOne.mockResolvedValue(retried(101))
    renderWithProviders(<RetryQueuePage />, route)
    const table = await screen.findByRole('table')
    await userEvent.click(within(table).getByRole('button', { name: 'Inspect TX-20261216-000101' }))
    const drawer = screen.getByRole('dialog', { name: 'Detail Pengecualian' })
    const confirm = within(drawer).getByRole('button', { name: 'Konfirmasi & Retry' })
    expect(confirm).toBeDisabled()

    // Act
    await userEvent.click(within(drawer).getByRole('checkbox', { name: /Saya memahami/ }))
    await userEvent.click(confirm)

    // Assert
    await waitFor(() => expect(api.retryOne).toHaveBeenCalledTimes(1))
    expect(api.retryOne.mock.calls[0][0]).toBe(101)
    expect(await screen.findByText('Retry berhasil')).toBeInTheDocument()
    expect(screen.queryByRole('dialog', { name: 'Detail Pengecualian' })).not.toBeInTheDocument()
  })

  it('drawer inspect: referensi tidak valid hanya bisa dibiarkan retry otomatis', async () => {
    // Arrange
    renderWithProviders(<RetryQueuePage />, route)
    const table = await screen.findByRole('table')

    // Act
    await userEvent.click(within(table).getByRole('button', { name: 'Inspect TX-20261216-000102' }))

    // Assert
    const drawer = screen.getByRole('dialog', { name: 'Detail Pengecualian' })
    expect(within(drawer).getByText('Nomor pelanggan ditolak biller')).toBeInTheDocument()
    expect(within(drawer).queryByRole('radio', { name: /Retry Now/ })).not.toBeInTheDocument()
    expect(within(drawer).getByRole('radio', { name: /Biarkan retry otomatis/ })).toHaveAttribute('aria-checked', 'true')
    expect(within(drawer).getByRole('button', { name: 'Konfirmasi' })).toBeDisabled()
  })
})
