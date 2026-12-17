import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { dashboardApi } from '../../dashboard/dashboard.api'
import type { BillerHealth } from '../../dashboard/dashboard.types'
import { ApiError } from '../../lib/errors'
import { schedulerApi } from '../../scheduler/scheduler.api'
import { useUiStore } from '../../stores/useUiStore'
import { loginAs, renderWithProviders } from '../../test/render'
import type { AdminBiller, AdminRole } from '../../types/database.types'
import type { BillerListQuery } from '../../types/feature.types'
import { billersApi } from '../billers.api'
import BillersPage from './BillersPage'

vi.mock('../billers.api')
vi.mock('../../dashboard/dashboard.api')
vi.mock('../../scheduler/scheduler.api')

const biller = (over: Partial<AdminBiller> = {}): AdminBiller => ({
  billerId: 1,
  billerCode: 'NETFLIX',
  displayName: 'Netflix',
  category: 'STREAMING',
  billingNature: 'FIXED',
  fixedAmount: '54990.00',
  bniFee: '2500.00',
  merchantFee: '1000.00',
  totalEstimated: '57490.00',
  regexValidator: null,
  logoUrl: null,
  status: 'ACTIVE',
  endpointUrl: 'https://sim-biller.bni.local/netflix/v1',
  createdAt: '2026-01-01T00:00:00Z',
  maintenanceReason: null,
  maintenanceNote: null,
  maintenanceAt: null,
  reactivateAt: null,
  ...over,
})

const netflix = biller()
const pln = biller({ billerId: 2, billerCode: 'PLN', displayName: 'PLN Pascabayar', category: 'UTILITIES', billingNature: 'DYNAMIC', status: 'MAINTENANCE', maintenanceReason: 'Pemeliharaan terjadwal mitra' })

const health: BillerHealth = {
  billerId: 1,
  billerCode: 'NETFLIX',
  displayName: 'Netflix',
  category: 'STREAMING',
  status: 'ACTIVE',
  activeMandates: 1200,
  todayTotal: 340,
  todaySuccess: 330,
  todayFailed: 5,
  todayRetry: 5,
  successRatePercent: '97.06',
  errorRatePercent: '1.47',
  latencyP95Ms: 520,
  health: 'WASPADA',
  settlement: 'NORMAL',
  retryQueue: 5,
  incidentSince: null,
  lastTransactionStatus: 'SUCCESS',
  lastTransactionAt: null,
  lastSuccessAt: null,
  lastPartnerErrorAt: null,
  consecutiveSuccesses: 0,
  isRecovering: false,
}

const page = (items: AdminBiller[]) => ({ items, meta: { page: 1, limit: 10, total: items.length, totalPages: 1 } })

/** Main table gets `rows`; the side "Biller dalam maintenance" card (status=MAINTENANCE, limit 50) gets `maintenance`. */
const mockList = (rows: AdminBiller[], maintenance: AdminBiller[] = []) =>
  vi.mocked(billersApi.list).mockImplementation(async (q: BillerListQuery) => page(q.limit === 50 ? maintenance : rows))

const renderPage = () => renderWithProviders(<BillersPage />, { route: '/admin/billers', path: '/admin/billers' })

const openRowMenu = async (name: string) => {
  const table = await screen.findByRole('table')
  await userEvent.click(within(table).getByRole('button', { name: `Aksi untuk ${name}` }))
  return screen.getByRole('menu')
}

describe('BillersPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    sessionStorage.clear()
    useUiStore.setState({ toasts: [] })
    loginAs('ADMIN_BIZ')
    mockList([netflix, pln], [pln])
    vi.mocked(dashboardApi.billerHealth).mockResolvedValue([health])
    vi.mocked(schedulerApi.status).mockResolvedValue({ cronEnabled: true, timezone: 'Asia/Jakarta', activeLocks: [], lastRuns: { DAILY_REMINDERS: null, DAILY_AUTO_DEBIT: null } })
  })

  it('state loading: tabel menampilkan skeleton', () => {
    // Arrange
    vi.mocked(billersApi.list).mockReturnValue(new Promise(() => {}))

    // Act
    renderPage()

    // Assert
    expect(screen.getByRole('status', { name: 'Memuat data' })).toBeInTheDocument()
    expect(screen.getByText('Katalog mitra Direct API')).toBeInTheDocument()
  })

  it('state empty: menampilkan EmptyState dan ajakan tambah biller', async () => {
    // Arrange
    mockList([])

    // Act
    renderPage()

    // Assert
    expect(await screen.findByText('Belum ada biller')).toBeInTheDocument()
    expect(screen.getByText('Tidak ada. Semua biller berjalan.')).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'Tambah Biller' })).toHaveLength(2)
  })

  it('state error: menampilkan pesan describeError + kode ref, Coba Lagi memuat ulang', async () => {
    // Arrange
    vi.mocked(billersApi.list).mockRejectedValue(new ApiError(500, 'INTERNAL_ERROR', 'ORA-00942', [], 'req-7'))
    renderPage()
    const alert = await screen.findByRole('alert')
    const callsBefore = vi.mocked(billersApi.list).mock.calls.length

    // Act
    await userEvent.click(within(alert).getByRole('button', { name: /Coba Lagi/ }))

    // Assert
    expect(within(alert).getByText('Terjadi gangguan di server')).toBeInTheDocument()
    expect(within(alert).getByText(/ref req-7/)).toBeInTheDocument()
    expect(screen.queryByText('ORA-00942')).not.toBeInTheDocument()
    await waitFor(() => expect(vi.mocked(billersApi.list).mock.calls.length).toBeGreaterThan(callsBefore))
  })

  it('state success: baris biller + data kesehatan + ringkasan di subjudul', async () => {
    // Arrange
    const expectedSubtitle = '2 biller · 1.200 mandat aktif · settlement T+0'

    // Act
    renderPage()

    // Assert
    const table = await screen.findByRole('table')
    expect(within(table).getByText('Netflix')).toBeInTheDocument()
    expect(within(table).getByText('PLN Pascabayar')).toBeInTheDocument()
    expect(await within(table).findByText('520 ms')).toBeInTheDocument()
    expect(within(table).getByText('Waspada')).toBeInTheDocument()
    expect(within(table).getByText('97,06%')).toBeInTheDocument()
    expect(screen.getByText(expectedSubtitle)).toBeInTheDocument()
  })

  it('kartu maintenance menampilkan alasan dan mode aktif kembali', async () => {
    // Arrange
    mockList([netflix], [pln, biller({ billerId: 3, displayName: 'Spotify', status: 'MAINTENANCE', reactivateAt: '2026-12-18T01:00:00Z' })])

    // Act
    renderPage()

    // Assert
    expect(await screen.findByText('Pemeliharaan terjadwal mitra')).toBeInTheDocument()
    expect(screen.getByText('Manual')).toBeInTheDocument()
    expect(screen.getByText('Terjadwal')).toBeInTheDocument()
  })

  it('filter status memanggil API dengan status terpilih dan halaman 1', async () => {
    // Arrange
    renderPage()
    await screen.findByRole('table')

    // Act
    await userEvent.click(screen.getByRole('combobox', { name: 'Filter status' }))
    await userEvent.click(screen.getByRole('option', { name: 'Nonaktif' }))

    // Assert
    await waitFor(() => expect(billersApi.list).toHaveBeenCalledWith(expect.objectContaining({ page: 1, limit: 10, status: 'INACTIVE' }), expect.any(AbortSignal)))
  })

  it('RBAC ADMIN_OPS: tombol tambah + ubah/hapus disembunyikan, ubah status tersedia', async () => {
    // Arrange
    loginAs('ADMIN_OPS')
    renderPage()

    // Act
    const menu = await openRowMenu('Netflix')

    // Assert
    expect(screen.queryByRole('link', { name: 'Tambah Biller' })).not.toBeInTheDocument()
    expect(within(menu).getByRole('menuitem', { name: 'Ubah ke Maintenance' })).toBeInTheDocument()
    expect(within(menu).getByRole('menuitem', { name: 'Nonaktifkan' })).toBeInTheDocument()
    expect(within(menu).queryByRole('menuitem', { name: 'Ubah data biller' })).not.toBeInTheDocument()
    expect(within(menu).queryByRole('menuitem', { name: 'Hapus biller' })).not.toBeInTheDocument()
  })

  it.each<AdminRole>(['ADMIN_BIZ', 'SUPER_ADMIN'])('RBAC %s: tombol tambah + ubah/hapus tersedia', async (role) => {
    // Arrange
    loginAs(role)
    renderPage()

    // Act
    const menu = await openRowMenu('Netflix')

    // Assert
    expect(screen.getByRole('link', { name: 'Tambah Biller' })).toHaveAttribute('href', '/admin/billers/new')
    expect(within(menu).getByRole('menuitem', { name: 'Ubah data biller' })).toBeInTheDocument()
    expect(within(menu).getByRole('menuitem', { name: 'Hapus biller' })).toBeInTheDocument()
  })

  it('biller maintenance menawarkan "Aktifkan sekarang", bukan "Ubah ke Maintenance"', async () => {
    // Arrange
    renderPage()

    // Act
    const menu = await openRowMenu('PLN Pascabayar')

    // Assert
    expect(within(menu).getByRole('menuitem', { name: 'Aktifkan sekarang' })).toBeInTheDocument()
    expect(within(menu).queryByRole('menuitem', { name: 'Ubah ke Maintenance' })).not.toBeInTheDocument()
  })

  it('menu "Ubah data biller" membuka halaman edit', async () => {
    // Arrange
    renderPage()
    const menu = await openRowMenu('Netflix')

    // Act
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Ubah data biller' }))

    // Assert
    expect(await screen.findByText('Halaman lain')).toBeInTheDocument()
  })

  it('menu "Ubah ke Maintenance" membuka modal circuit breaker', async () => {
    // Arrange
    renderPage()
    const menu = await openRowMenu('Netflix')

    // Act
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Ubah ke Maintenance' }))

    // Assert
    expect(screen.getByRole('dialog', { name: 'Ubah status Netflix ke Maintenance?' })).toBeInTheDocument()
  })

  it('hapus biller: konfirmasi memanggil DELETE (soft delete) lalu toast sukses', async () => {
    // Arrange
    vi.mocked(billersApi.remove).mockResolvedValue({ ...netflix, status: 'INACTIVE' })
    renderPage()
    const menu = await openRowMenu('Netflix')
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Hapus biller' }))
    const dialog = screen.getByRole('dialog', { name: 'Hapus Netflix?' })

    // Act
    await userEvent.click(within(dialog).getByRole('button', { name: 'Hapus biller' }))

    // Assert
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(vi.mocked(billersApi.remove).mock.calls[0][0]).toBe(1)
    expect(screen.getByText('Netflix dihapus')).toBeInTheDocument()
  })
  it('kartu batch harian: job berjalan tampil badge "Sedang berjalan" dan progres', async () => {
    // Arrange
    vi.mocked(schedulerApi.status).mockResolvedValue({ cronEnabled: true, timezone: 'Asia/Jakarta', activeLocks: ['DAILY_REMINDERS'], lastRuns: { DAILY_REMINDERS: null, DAILY_AUTO_DEBIT: null } })

    // Act
    renderPage()

    // Assert
    const bar = await screen.findByRole('progressbar', { name: 'Progres batch harian' })
    expect(bar).toHaveAttribute('aria-valuenow', '0')
    expect(screen.getByText('Sedang berjalan')).toBeInTheDocument()
    expect(screen.getByText('Sedang mengirim pengingat tagihan…')).toBeInTheDocument()
  })
})
