import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { dashboardApi } from '../../dashboard/dashboard.api'
import type { BillerHealth } from '../../dashboard/dashboard.types'
import { ApiError } from '../../lib/errors'
import { useUiStore } from '../../stores/useUiStore'
import { loginAs, renderWithProviders } from '../../test/render'
import type { AdminBiller } from '../../types/database.types'
import { billersApi } from '../billers.api'
import { BillerStatusModal } from './BillerStatusModal'

vi.mock('../billers.api')
vi.mock('../../dashboard/dashboard.api')

const netflix: AdminBiller = {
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
}

const health = (over: Partial<BillerHealth> = {}): BillerHealth => ({
  billerId: 1,
  billerCode: 'NETFLIX',
  displayName: 'Netflix',
  category: 'STREAMING',
  status: 'ACTIVE',
  activeMandates: 1200,
  todayTotal: 100,
  todaySuccess: 90,
  todayFailed: 5,
  todayRetry: 5,
  successRatePercent: '90.00',
  errorRatePercent: '5.00',
  latencyP95Ms: 520,
  health: 'WASPADA',
  settlement: 'NORMAL',
  retryQueue: 7,
  incidentSince: null,
  lastTransactionStatus: 'SUCCESS',
  lastTransactionAt: null,
  lastSuccessAt: null,
  lastPartnerErrorAt: null,
  consecutiveSuccesses: 0,
  isRecovering: false,
  ...over,
})

const REASON = 'Gangguan endpoint mitra (504 Gateway Timeout)'

const open = (biller: AdminBiller, target: AdminBiller['status'], onClose = vi.fn()) => {
  renderWithProviders(<BillerStatusModal biller={biller} target={target} onClose={onClose} />)
  return { onClose, dialog: screen.getByRole('dialog') }
}

const pickReason = async () => {
  await userEvent.click(screen.getByRole('combobox', { name: /Alasan/ }))
  await userEvent.click(screen.getByRole('option', { name: REASON }))
}

describe('BillerStatusModal', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-16T03:00:00Z')) // 10.00 WIB
    useUiStore.setState({ toasts: [] })
    loginAs('ADMIN_OPS')
    vi.mocked(dashboardApi.billerHealth).mockResolvedValue([health()])
  })
  afterEach(() => vi.useRealTimers())

  it('menampilkan dampak dengan jumlah mandat & antrean dari biller-health', async () => {
    // Arrange
    const target = 'MAINTENANCE'

    // Act
    open(netflix, target)

    // Assert
    expect(screen.getByRole('dialog', { name: 'Ubah status Netflix ke Maintenance?' })).toBeInTheDocument()
    expect(await screen.findByText('Batch berikutnya menunda ±1.200 penagihan Netflix.')).toBeInTheDocument()
    expect(screen.getByText(/7 transaksi di Retry Queue tetap tertahan/)).toBeInTheDocument()
  })

  it('maintenance tanpa alasan: menampilkan error dan tidak mengirim request', async () => {
    // Arrange
    const { onClose } = open(netflix, 'MAINTENANCE')

    // Act
    await userEvent.click(screen.getByRole('button', { name: 'Ubah ke Maintenance' }))

    // Assert
    expect(screen.getByText('Pilih alasan agar tim lain tahu kenapa biller ditahan')).toBeInTheDocument()
    expect(billersApi.setStatus).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('maintenance manual: mengirim alasan + catatan tanpa reactivateAt lalu menutup modal', async () => {
    // Arrange
    vi.mocked(billersApi.setStatus).mockResolvedValue({ ...netflix, status: 'MAINTENANCE' })
    const { onClose } = open(netflix, 'MAINTENANCE')
    await pickReason()
    await userEvent.type(screen.getByRole('textbox', { name: 'Catatan untuk tim' }), '  Tunggu konfirmasi mitra  ')

    // Act
    await userEvent.click(screen.getByRole('button', { name: 'Ubah ke Maintenance' }))

    // Assert
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    expect(billersApi.setStatus).toHaveBeenCalledWith(1, { status: 'MAINTENANCE', reason: REASON, note: 'Tunggu konfirmasi mitra', reactivateAt: undefined })
    expect(screen.getByText('Netflix: Aktif → Maintenance')).toBeInTheDocument()
    expect(screen.getByText('Aktifkan kembali secara manual setelah mitra pulih')).toBeInTheDocument()
  })

  it('maintenance terjadwal: mengirim reactivateAt ISO dari tanggal + jam WIB yang dipilih', async () => {
    // Arrange
    const reactivateAt = '2026-12-18T01:00:00.000Z' // 18 Des 2026 08.00 WIB
    vi.mocked(billersApi.setStatus).mockResolvedValue({ ...netflix, status: 'MAINTENANCE', reactivateAt })
    const { onClose } = open(netflix, 'MAINTENANCE')
    await pickReason()
    await userEvent.click(screen.getByRole('radio', { name: /Terjadwal/ }))
    await userEvent.click(screen.getByRole('button', { name: '2026-12-18' }))
    await userEvent.click(screen.getByRole('combobox', { name: 'Jam aktif kembali' }))
    await userEvent.click(screen.getByRole('option', { name: '08:00 WIB' }))

    // Act
    await userEvent.click(screen.getByRole('button', { name: 'Ubah ke Maintenance' }))

    // Assert
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    expect(billersApi.setStatus).toHaveBeenCalledWith(1, { status: 'MAINTENANCE', reason: REASON, reactivateAt })
    expect(screen.getByText(/^Aktif kembali otomatis/)).toBeInTheDocument()
  })

  it('maintenance terjadwal di waktu lampau: menolak sebelum request', async () => {
    // Arrange
    open(netflix, 'MAINTENANCE')
    await pickReason()
    await userEvent.click(screen.getByRole('radio', { name: /Terjadwal/ }))
    await userEvent.click(screen.getByRole('button', { name: '2026-12-16' }))
    await userEvent.click(screen.getByRole('combobox', { name: 'Jam aktif kembali' }))
    await userEvent.click(screen.getByRole('option', { name: '09:00 WIB' }))

    // Act
    await userEvent.click(screen.getByRole('button', { name: 'Ubah ke Maintenance' }))

    // Assert
    expect(screen.getByText('Pilih waktu setelah sekarang')).toBeInTheDocument()
    expect(billersApi.setStatus).not.toHaveBeenCalled()
  })

  it('aktifkan biller maintenance: hanya mengirim status tanpa field alasan', async () => {
    // Arrange
    vi.mocked(billersApi.setStatus).mockResolvedValue(netflix)
    const { onClose, dialog } = open({ ...netflix, status: 'MAINTENANCE' }, 'ACTIVE')

    // Act
    await userEvent.click(within(dialog).getByRole('button', { name: 'Ubah ke Aktif' }))

    // Assert
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    expect(billersApi.setStatus).toHaveBeenCalledWith(1, { status: 'ACTIVE' })
    expect(within(dialog).queryByRole('combobox', { name: /Alasan/ })).not.toBeInTheDocument()
    expect(screen.getByText('Netflix: Maintenance → Aktif')).toBeInTheDocument()
  })

  it('request gagal: modal tetap terbuka', async () => {
    // Arrange
    vi.mocked(billersApi.setStatus).mockRejectedValue(new ApiError(500, 'INTERNAL_ERROR', 'boom'))
    const { onClose } = open(netflix, 'INACTIVE')

    // Act
    await userEvent.click(screen.getByRole('button', { name: 'Ubah ke Nonaktif' }))

    // Assert
    await waitFor(() => expect(billersApi.setStatus).toHaveBeenCalledWith(1, { status: 'INACTIVE' }))
    expect(onClose).not.toHaveBeenCalled()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('tombol Batal menutup modal tanpa request', async () => {
    // Arrange
    const { onClose } = open(netflix, 'MAINTENANCE')

    // Act
    await userEvent.click(screen.getByRole('button', { name: 'Batal' }))

    // Assert
    expect(onClose).toHaveBeenCalledOnce()
    expect(billersApi.setStatus).not.toHaveBeenCalled()
  })
})
