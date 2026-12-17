import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { dashboardApi } from '../../dashboard/dashboard.api'
import type { Overview } from '../../dashboard/dashboard.types'
import { ApiError } from '../../lib/errors'
import { exportCsv } from '../../lib/report'
import { loginAs, renderWithProviders } from '../../test/render'
import BatchPage from './BatchPage'

vi.mock('../../dashboard/dashboard.api', () => ({ dashboardApi: { overview: vi.fn(), billerHealth: vi.fn(), incident: vi.fn() } }))
// File download (Blob/print window) is not available in jsdom; only the call is asserted.
vi.mock('../../lib/report', () => ({ exportCsv: vi.fn(), exportXls: vi.fn(), exportPdf: vi.fn() }))

const overview = vi.mocked(dashboardApi.overview)

function makeOverview(over: Partial<Overview> = {}): Overview {
  return {
    fromDate: '2026-12-16',
    toDate: '2026-12-16',
    category: null,
    kpi: { total: 1200, success: 1190, failed: 4, retry: 6, pending: 0, successRatePercent: '99.17', settledVolume: '2500000.00', feeBasedIncome: '2500.00' },
    trend: [{ date: '2026-12-16', success: 1190, failed: 4, retry: 6 }],
    categories: [{ category: 'STREAMING', total: 1200 }],
    topBillers: [{ billerId: 1, billerCode: 'NETFLIX', displayName: 'Netflix', category: 'STREAMING', total: 1200, success: 1190, failed: 4, retry: 6, successRatePercent: '99.17' }],
    ...over,
  }
}

describe('BatchPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-16T03:00:00Z'))
    sessionStorage.clear()
    vi.clearAllMocks()
    loginAs('ADMIN_OPS')
  })
  afterEach(() => vi.useRealTimers())

  it('menampilkan skeleton dan menonaktifkan ekspor saat data dimuat', () => {
    // Arrange
    overview.mockReturnValue(new Promise(() => {}))

    // Act
    renderWithProviders(<BatchPage />)

    // Assert
    expect(screen.getByText('Memuat…')).toBeInTheDocument()
    expect(screen.queryByText('Success rate hari ini')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Ekspor laporan/ })).toBeDisabled()
  })

  it('menampilkan KPI dengan format Rupiah dan persen', async () => {
    // Arrange
    overview.mockResolvedValue(makeOverview())

    // Act
    renderWithProviders(<BatchPage />)

    // Assert
    expect(await screen.findByText('Success rate hari ini')).toBeInTheDocument()
    expect(screen.getAllByText('99,17%').length).toBeGreaterThan(0)
    expect(screen.getByText('● SLA ≥ 98,5% terpenuhi')).toBeInTheDocument()
    expect(screen.getByText('Rp2,5 jt')).toBeInTheDocument()
    expect(screen.getByText('Rp 2.500.000 tuntas')).toBeInTheDocument()
    expect(screen.getByText('Rp2,5 rb')).toBeInTheDocument()
    expect(screen.getByText('Rp 2.500')).toBeInTheDocument()
    expect(screen.getByText('1.190 sukses · 6 antre · 4 gagal')).toBeInTheDocument()
  })

  it('menampilkan tabel 5 biller terbesar', async () => {
    // Arrange
    overview.mockResolvedValue(makeOverview())

    // Act
    renderWithProviders(<BatchPage />)

    // Assert
    const table = await screen.findByRole('table')
    expect(within(table).getByText('Netflix')).toBeInTheDocument()
    expect(within(table).getByText('Streaming')).toBeInTheDocument()
  })

  it('menandai success rate di bawah SLA', async () => {
    // Arrange
    overview.mockResolvedValue(makeOverview({ kpi: { ...makeOverview().kpi, successRatePercent: '90.00' } }))

    // Act
    renderWithProviders(<BatchPage />)

    // Assert
    expect(await screen.findByText('● Di bawah SLA 98,5%')).toBeInTheDocument()
  })

  it('menampilkan empty state saat periode tanpa transaksi', async () => {
    // Arrange
    overview.mockResolvedValue(makeOverview({ trend: [{ date: '2026-12-16', success: 0, failed: 0, retry: 0 }], categories: [], topBillers: [] }))

    // Act
    renderWithProviders(<BatchPage />)

    // Assert
    expect(await screen.findAllByText('Belum ada transaksi')).toHaveLength(3)
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('menampilkan error dengan kode referensi lalu memuat ulang lewat Coba Lagi', async () => {
    // Arrange
    overview.mockRejectedValueOnce(new ApiError(500, 'INTERNAL_ERROR', 'boom', [], 'req-123'))
    overview.mockResolvedValueOnce(makeOverview())
    renderWithProviders(<BatchPage />)
    const alert = await screen.findByRole('alert')

    // Act
    await userEvent.click(within(alert).getByRole('button', { name: 'Coba Lagi' }))

    // Assert
    expect(alert).toHaveTextContent('Terjadi gangguan di server')
    expect(alert).toHaveTextContent('INTERNAL_ERROR · ref req-123')
    expect(await screen.findByText('Success rate hari ini')).toBeInTheDocument()
  })

  it('meminta overview hari ini (WIB) saat pertama dibuka', async () => {
    // Arrange
    overview.mockResolvedValue(makeOverview())

    // Act
    renderWithProviders(<BatchPage />)

    // Assert
    await waitFor(() => expect(overview).toHaveBeenCalledWith({ fromDate: '2026-12-16', toDate: '2026-12-16', category: undefined }, expect.any(AbortSignal)))
  })

  it('mengganti periode ke 7 hari', async () => {
    // Arrange
    overview.mockResolvedValue(makeOverview())
    renderWithProviders(<BatchPage />)
    await screen.findByText('Success rate hari ini')

    // Act
    await userEvent.click(screen.getByRole('radio', { name: '7 Hari' }))

    // Assert
    await waitFor(() => expect(overview).toHaveBeenLastCalledWith({ fromDate: '2026-12-10', toDate: '2026-12-16', category: undefined }, expect.any(AbortSignal)))
    expect(screen.getByRole('radio', { name: '7 Hari' })).toHaveAttribute('aria-checked', 'true')
  })

  it('memfilter berdasarkan kategori', async () => {
    // Arrange
    overview.mockResolvedValue(makeOverview())
    renderWithProviders(<BatchPage />)
    await screen.findByText('Success rate hari ini')

    // Act
    await userEvent.click(screen.getByRole('combobox', { name: 'Filter kategori' }))
    await userEvent.click(screen.getByRole('option', { name: 'Utilitas' }))

    // Assert
    await waitFor(() => expect(overview).toHaveBeenLastCalledWith({ fromDate: '2026-12-16', toDate: '2026-12-16', category: 'UTILITIES' }, expect.any(AbortSignal)))
  })

  it('membuka popover rentang tanggal dari tab Rentang', async () => {
    // Arrange
    overview.mockResolvedValue(makeOverview())
    renderWithProviders(<BatchPage />)
    await screen.findByText('Success rate hari ini')

    // Act
    await userEvent.click(screen.getByRole('radio', { name: 'Rentang' }))

    // Assert
    const dialog = screen.getByRole('dialog', { name: 'Pilih rentang tanggal' })
    expect(within(dialog).getByRole('button', { name: 'Terapkan' })).toBeEnabled()
  })

  it('mengekspor laporan CSV lewat menu Ekspor', async () => {
    // Arrange
    overview.mockResolvedValue(makeOverview())
    renderWithProviders(<BatchPage />)
    await screen.findByText('Success rate hari ini')

    // Act
    await userEvent.click(screen.getByRole('button', { name: /Ekspor laporan/ }))
    await userEvent.click(screen.getByRole('menuitem', { name: 'CSV' }))

    // Assert
    expect(exportCsv).toHaveBeenCalledWith(expect.objectContaining({ title: 'Batch & Recurring Analytics', printedBy: 'Tester (tester)' }))
  })
})
