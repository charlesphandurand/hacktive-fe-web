import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { billersApi } from '../../billers/billers.api'
import { ApiError } from '../../lib/errors'
import { loginAs, renderWithProviders } from '../../test/render'
import { transactionsApi } from '../../transactions/transactions.api'
import type { AdminBiller } from '../../types/database.types'
import { dashboardApi } from '../dashboard.api'
import type { BillerHealth, Incident } from '../dashboard.types'
import IncidentPage from './IncidentPage'

vi.mock('../dashboard.api', () => ({ dashboardApi: { overview: vi.fn(), billerHealth: vi.fn(), incident: vi.fn() } }))
vi.mock('../../billers/billers.api', () => ({ billersApi: { list: vi.fn(), create: vi.fn(), update: vi.fn(), setStatus: vi.fn(), remove: vi.fn() } }))
vi.mock('../../transactions/transactions.api', () => ({ transactionsApi: { retryQueue: vi.fn(), retryQueueSummary: vi.fn(), processRetryQueue: vi.fn(), retryOne: vi.fn() } }))

const dash = vi.mocked(dashboardApi)
const route = { route: '/admin/incidents', path: '/admin/incidents' }

function makeHealth(over: Partial<BillerHealth> = {}): BillerHealth {
  return {
    billerId: 1,
    billerCode: 'NETFLIX',
    displayName: 'Netflix',
    category: 'STREAMING',
    status: 'ACTIVE',
    activeMandates: 150,
    todayTotal: 40,
    todaySuccess: 28,
    todayFailed: 0,
    todayRetry: 12,
    successRatePercent: '70.00',
    errorRatePercent: '30.00',
    latencyP95Ms: 2400,
    health: 'DEGRADED',
    settlement: 'TERTUNDA',
    retryQueue: 12,
    incidentSince: '2026-12-16T01:30:00Z',
    lastTransactionStatus: 'RETRY_QUEUE',
    lastTransactionAt: '2026-12-16T02:50:00Z',
    lastSuccessAt: null,
    lastPartnerErrorAt: '2026-12-16T02:50:00Z',
    consecutiveSuccesses: 0,
    isRecovering: false,
    ...over,
  }
}

const netflix = makeHealth()
const pln = makeHealth({ billerId: 2, billerCode: 'PLN', displayName: 'PLN', category: 'UTILITIES', health: 'WASPADA', latencyP95Ms: 520, errorRatePercent: '2.00', incidentSince: null })
const normal = (id: number) => makeHealth({ billerId: id, billerCode: `B${id}`, displayName: `Biller ${id}`, health: 'NORMAL', latencyP95Ms: 120, incidentSince: null })

function makeIncident(h: BillerHealth = netflix, over: Partial<Incident> = {}): Incident {
  return {
    biller: { ...h, endpointUrl: 'https://api.partner.test/charge', billingNature: 'FIXED', maintenanceReason: null, reactivateAt: null },
    thresholdMs: 400,
    latency: [{ at: '2026-12-16T02:00:00Z', p95Ms: 2400 }],
    impact: { heldTransactions: 12, heldAmount: '2500000.00', heldFee: '2500.00', activeMandates: 150 },
    events: [{ at: '2026-12-16T01:30:00Z', title: 'Timeout pertama', detail: 'HTTP 504 dari mitra', tone: 'danger' }],
    ...over,
  }
}

const adminBiller = (id: number, name: string): AdminBiller => ({
  billerId: id,
  billerCode: name.toUpperCase(),
  displayName: name,
  category: 'STREAMING',
  billingNature: 'FIXED',
  fixedAmount: '54000.00',
  bniFee: '990.00',
  merchantFee: '0.00',
  totalEstimated: '54990.00',
  regexValidator: null,
  logoUrl: null,
  status: 'ACTIVE',
  endpointUrl: 'https://api.partner.test/charge',
  createdAt: '2026-01-01T00:00:00Z',
  maintenanceReason: null,
  maintenanceNote: null,
  maintenanceAt: null,
  reactivateAt: null,
})

describe('IncidentPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-16T03:00:00Z'))
    vi.clearAllMocks()
    loginAs('ADMIN_OPS')
    dash.billerHealth.mockResolvedValue([pln, netflix, normal(3), normal(4)])
    dash.incident.mockImplementation(async (id) => makeIncident(id === 2 ? pln : netflix))
    vi.mocked(billersApi.list).mockResolvedValue({ items: [adminBiller(1, 'Netflix'), adminBiller(2, 'PLN')], meta: { page: 1, limit: 100, total: 2, totalPages: 1 } })
  })
  afterEach(() => vi.useRealTimers())

  it('menampilkan kerangka memuat saat kesehatan biller belum datang', () => {
    // Arrange
    dash.billerHealth.mockReturnValue(new Promise(() => {}))

    // Act
    renderWithProviders(<IncidentPage />, route)

    // Assert
    expect(screen.getByRole('heading', { level: 1, name: 'Insiden Biller' })).toBeInTheDocument()
    expect(screen.queryByText('Status biller')).not.toBeInTheDocument()
    expect(dash.incident).not.toHaveBeenCalled()
  })

  it('menampilkan error kesehatan biller dengan kode referensi', async () => {
    // Arrange
    dash.billerHealth.mockRejectedValue(new ApiError(500, 'INTERNAL_ERROR', 'boom', [], 'req-42'))

    // Act
    renderWithProviders(<IncidentPage />, route)

    // Assert
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Terjadi gangguan di server')
    expect(alert).toHaveTextContent('INTERNAL_ERROR · ref req-42')
    expect(within(alert).getByRole('button', { name: 'Coba Lagi' })).toBeInTheDocument()
  })

  it('menampilkan empty state saat semua biller normal', async () => {
    // Arrange
    dash.billerHealth.mockResolvedValue([normal(3), normal(4)])

    // Act
    renderWithProviders(<IncidentPage />, route)

    // Assert
    expect(await screen.findByText('Tidak ada insiden aktif')).toBeInTheDocument()
    expect(screen.getByText('2 biller lainnya')).toBeInTheDocument()
    expect(dash.incident).not.toHaveBeenCalled()
  })

  it('otomatis memilih biller DEGRADED lalu menampilkan ringkasan insiden', async () => {
    // Arrange
    renderWithProviders(<IncidentPage />, route)

    // Act
    const headline = await screen.findByRole('heading', { name: 'Netflix mengalami gangguan koneksi' })

    // Assert
    expect(headline).toBeInTheDocument()
    expect(dash.incident).toHaveBeenCalledWith(1, expect.any(AbortSignal))
    expect(screen.getByText('504 Gateway Timeout')).toBeInTheDocument()
    expect(screen.getByText(/1 jam 30 menit/)).toBeInTheDocument()
    expect(screen.getByText('Timeout pertama')).toBeInTheDocument()
  })

  it('menampilkan dampak antrean dengan format Rupiah', async () => {
    // Arrange
    renderWithProviders(<IncidentPage />, route)

    // Act
    await screen.findByRole('heading', { name: 'Netflix mengalami gangguan koneksi' })

    // Assert
    expect(screen.getByText('Transaksi tertahan').nextSibling).toHaveTextContent('12')
    expect(screen.getByText('Rp2,5 jt')).toBeInTheDocument()
    expect(screen.getByText('Rp 2.500.000')).toBeInTheDocument()
    expect(screen.getByText('Rp2,5 rb')).toBeInTheDocument()
    expect(screen.getByText('±150')).toBeInTheDocument()
  })

  it('menampilkan empty state log kejadian saat belum ada kejadian', async () => {
    // Arrange
    dash.incident.mockResolvedValue(makeIncident(netflix, { events: [] }))

    // Act
    renderWithProviders(<IncidentPage />, route)

    // Assert
    expect(await screen.findByText('Belum ada kejadian')).toBeInTheDocument()
  })

  it('menampilkan error detail insiden dengan kode referensi', async () => {
    // Arrange
    dash.incident.mockRejectedValue(new ApiError(404, 'BILLER_NOT_FOUND', 'nope', [], 'req-9'))

    // Act
    renderWithProviders(<IncidentPage />, route)

    // Assert
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Biller tidak ditemukan')
    expect(alert).toHaveTextContent('BILLER_NOT_FOUND · ref req-9')
  })

  it('memakai billerId dari URL', async () => {
    // Arrange
    const withParam = { ...route, route: '/admin/incidents?billerId=2' }

    // Act
    renderWithProviders(<IncidentPage />, withParam)

    // Assert
    expect(await screen.findByRole('heading', { name: 'PLN melambat' })).toBeInTheDocument()
    expect(dash.incident).toHaveBeenCalledWith(2, expect.any(AbortSignal))
  })

  it('berpindah biller lewat daftar status', async () => {
    // Arrange
    renderWithProviders(<IncidentPage />, route)
    await screen.findByRole('heading', { name: 'Netflix mengalami gangguan koneksi' })

    // Act
    await userEvent.click(screen.getByRole('button', { name: /^PLN/ }))

    // Assert
    expect(await screen.findByRole('heading', { name: 'PLN melambat' })).toBeInTheDocument()
    expect(dash.incident).toHaveBeenLastCalledWith(2, expect.any(AbortSignal))
  })

  it('memfilter daftar status biller per kesehatan', async () => {
    // Arrange
    renderWithProviders(<IncidentPage />, route)
    await screen.findByRole('heading', { name: 'Netflix mengalami gangguan koneksi' })

    // Act
    await userEvent.click(screen.getByRole('radio', { name: 'Waspada (1)' }))

    // Assert
    expect(screen.getByRole('button', { name: /^PLN/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Netflix/ })).not.toBeInTheDocument()
    expect(screen.queryByText('2 biller lainnya')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('radio', { name: 'Normal (2)' }))
    expect(screen.getByRole('button', { name: /^Biller 3/ })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('radio', { name: 'Maintenance (0)' }))
    expect(screen.getByText('Tidak ada biller Maintenance.')).toBeInTheDocument()
  })

  it('ADMIN_OPS memproses Retry Queue lewat Switch to Retry', async () => {
    // Arrange
    vi.mocked(transactionsApi.processRetryQueue).mockResolvedValue({ processedCount: 12, succeededCount: 10, requeuedCount: 2, failedCount: 0, items: [] })
    renderWithProviders(<IncidentPage />, route)

    // Act
    await userEvent.click(await screen.findByRole('button', { name: 'Switch to Retry' }))

    // Assert
    expect(await screen.findByText('10 sukses · 2 antre ulang · 0 gagal')).toBeInTheDocument()
    expect(transactionsApi.processRetryQueue).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('link', { name: /Retry Queue/ })).toHaveAttribute('href', '/admin/retry-queue?billerId=1')
  })

  it('ADMIN_BIZ tidak melihat aksi retry tetapi bisa Hold Batch', async () => {
    // Arrange
    loginAs('ADMIN_BIZ')
    renderWithProviders(<IncidentPage />, route)

    // Act
    await userEvent.click(await screen.findByRole('button', { name: 'Hold Batch Netflix' }))

    // Assert
    expect(screen.queryByRole('button', { name: 'Switch to Retry' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Retry Queue/ })).not.toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'Ubah status Netflix ke Maintenance?' })).toBeInTheDocument()
  })

  it('menampilkan Aktifkan sekarang untuk biller maintenance', async () => {
    // Arrange
    const maint = makeHealth({ status: 'MAINTENANCE', health: 'MAINTENANCE', incidentSince: null, latencyP95Ms: null })
    dash.billerHealth.mockResolvedValue([maint])
    dash.incident.mockResolvedValue(makeIncident(maint, { impact: { heldTransactions: 3, heldAmount: '0.00', heldFee: '0.00', activeMandates: 150 } }))

    // Act
    renderWithProviders(<IncidentPage />, route)

    // Assert
    expect(await screen.findByRole('heading', { name: 'Netflix dalam maintenance' })).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: 'Aktifkan sekarang' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Switch to Retry' })).not.toBeInTheDocument()
  })
})
