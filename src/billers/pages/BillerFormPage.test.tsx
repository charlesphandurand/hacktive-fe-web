import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../lib/errors'
import { useUiStore } from '../../stores/useUiStore'
import { loginAs, renderWithProviders } from '../../test/render'
import type { AdminBiller } from '../../types/database.types'
import { billersApi } from '../billers.api'
import BillerFormPage from './BillerFormPage'

vi.mock('../billers.api')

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

const page = (items: AdminBiller[]) => ({ items, meta: { page: 1, limit: 100, total: items.length, totalPages: 1 } })

const renderNew = () => renderWithProviders(<BillerFormPage />, { route: '/admin/billers/new', path: '/admin/billers/new' })
const renderEdit = (id = 1) => renderWithProviders(<BillerFormPage />, { route: `/admin/billers/${id}/edit`, path: '/admin/billers/:billerId/edit' })

const retype = async (label: RegExp, value: string) => {
  const input = screen.getByLabelText(label)
  await userEvent.clear(input)
  await userEvent.type(input, value)
}

const fillValidForm = async () => {
  await userEvent.type(screen.getByLabelText(/Nama tampilan/), 'Disney+ Hotstar')
  await userEvent.type(screen.getByLabelText(/Kode biller/), 'disney_hotstar')
  await retype(/Nominal tetap/, '54990')
  await retype(/Fee BNI/, '2.500')
  await retype(/Fee merchant/, '1000,5')
  await userEvent.type(screen.getByLabelText(/Endpoint URL/), 'https://sim-biller.bni.local/disney/v1')
  await userEvent.click(screen.getByRole('radio', { name: /Langsung tampil dan bisa didaftarkan nasabah/ }))
}

describe('BillerFormPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    sessionStorage.clear()
    useUiStore.setState({ toasts: [] })
    loginAs('ADMIN_BIZ')
  })

  it('form kosong: menampilkan error Zod dan tidak mengirim request', async () => {
    // Arrange
    renderNew()

    // Act
    await userEvent.click(screen.getByRole('button', { name: 'Simpan Biller' }))

    // Assert
    expect(screen.getByText(/field perlu diperbaiki sebelum biller bisa disimpan/)).toBeInTheDocument()
    expect(screen.getByText('Minimal 2 karakter')).toBeInTheDocument()
    expect(screen.getByText('Minimal 3 karakter')).toBeInTheDocument()
    expect(screen.getByText('URL tidak valid')).toBeInTheDocument()
    expect(billersApi.create).not.toHaveBeenCalled()
  })

  it('biller FIXED dengan nominal 0: ditolak sebelum request', async () => {
    // Arrange
    renderNew()
    await fillValidForm()
    await retype(/Nominal tetap/, '0')

    // Act
    await userEvent.click(screen.getByRole('button', { name: 'Simpan Biller' }))

    // Assert
    expect(screen.getByText('Nominal tetap wajib > 0 untuk biller Fixed')).toBeInTheDocument()
    expect(billersApi.create).not.toHaveBeenCalled()
  })

  it('fee dengan 3 desimal: ditolak sebelum request', async () => {
    // Arrange
    renderNew()
    await fillValidForm()
    await retype(/Fee BNI/, '10,555')

    // Act
    await userEvent.click(screen.getByRole('button', { name: 'Simpan Biller' }))

    // Assert
    expect(screen.getByText('Fee BNI harus angka ≥ 0 dengan maks. 2 desimal')).toBeInTheDocument()
    expect(billersApi.create).not.toHaveBeenCalled()
  })

  it('tambah biller valid: mengirim payload dengan uang string 2 desimal lalu kembali ke daftar', async () => {
    // Arrange
    vi.mocked(billersApi.create).mockResolvedValue({ ...netflix, billerId: 9, billerCode: 'DISNEY_HOTSTAR', displayName: 'Disney+ Hotstar' })
    renderNew()
    await fillValidForm()

    // Act
    await userEvent.click(screen.getByRole('button', { name: 'Simpan Biller' }))

    // Assert
    expect(await screen.findByText('Halaman lain')).toBeInTheDocument()
    expect(billersApi.create).toHaveBeenCalledWith({
      billerCode: 'DISNEY_HOTSTAR',
      displayName: 'Disney+ Hotstar',
      category: 'STREAMING',
      billingNature: 'FIXED',
      fixedAmount: '54990.00',
      bniFee: '2500.00',
      merchantFee: '1000.50',
      regexValidator: null,
      endpointUrl: 'https://sim-biller.bni.local/disney/v1',
      logoUrl: null,
    })
    expect(billersApi.setStatus).not.toHaveBeenCalled()
    expect(screen.getByText('Biller berhasil ditambahkan')).toBeInTheDocument()
  })

  it('status awal Maintenance: setelah create, status di-set lewat request kedua', async () => {
    // Arrange
    vi.mocked(billersApi.create).mockResolvedValue({ ...netflix, billerId: 9 })
    vi.mocked(billersApi.setStatus).mockResolvedValue({ ...netflix, billerId: 9, status: 'MAINTENANCE' })
    renderNew()
    await fillValidForm()
    await userEvent.click(screen.getByRole('radio', { name: /Tersimpan, belum bisa didaftarkan nasabah/ }))

    // Act
    await userEvent.click(screen.getByRole('button', { name: 'Simpan Biller' }))

    // Assert
    await waitFor(() => expect(billersApi.setStatus).toHaveBeenCalledWith(9, { status: 'MAINTENANCE', reason: 'Status awal saat biller didaftarkan' }))
  })

  it('jenis DYNAMIC: menyembunyikan nominal tetap dan tidak mewajibkannya', async () => {
    // Arrange
    vi.mocked(billersApi.create).mockResolvedValue(netflix)
    renderNew()
    await fillValidForm()
    await retype(/Nominal tetap/, '0')

    // Act
    await userEvent.click(screen.getByRole('radio', { name: 'DYNAMIC' }))
    await userEvent.click(screen.getByRole('button', { name: 'Simpan Biller' }))

    // Assert
    expect(screen.queryByLabelText(/Nominal tetap/)).not.toBeInTheDocument()
    await waitFor(() => expect(billersApi.create).toHaveBeenCalledWith(expect.objectContaining({ billingNature: 'DYNAMIC', fixedAmount: '0.00' })))
  })

  it('uji regex live: "Cocok" untuk nomor yang sesuai pola', async () => {
    // Arrange
    renderNew()
    await userEvent.click(screen.getByLabelText('Regex validator'))
    await userEvent.paste('^08[0-9]{8,11}$')

    // Act
    await userEvent.type(screen.getByLabelText('Uji regex'), '081234567890')

    // Assert
    expect(screen.getAllByText('Cocok').length).toBeGreaterThan(0)
  })

  it('regex tidak bisa dikompilasi: ditolak sebelum request', async () => {
    // Arrange
    renderNew()
    await fillValidForm()
    await userEvent.click(screen.getByLabelText('Regex validator'))
    await userEvent.paste('[')

    // Act
    await userEvent.click(screen.getByRole('button', { name: 'Simpan Biller' }))

    // Assert
    expect(screen.getByText('Regex tidak dapat dikompilasi')).toBeInTheDocument()
    expect(billersApi.create).not.toHaveBeenCalled()
  })

  it('error validasi dari BE: pesan per field ditampilkan', async () => {
    // Arrange
    vi.mocked(billersApi.create).mockRejectedValue(new ApiError(409, 'BILLER_CODE_EXISTS', 'exists', [{ field: 'billerCode', reason: 'Kode biller sudah dipakai' }]))
    renderNew()
    await fillValidForm()

    // Act
    await userEvent.click(screen.getByRole('button', { name: 'Simpan Biller' }))

    // Assert
    expect(await screen.findByText('Kode biller sudah dipakai')).toBeInTheDocument()
    expect(screen.queryByText('Halaman lain')).not.toBeInTheDocument()
  })

  it('mode ubah - loading: menampilkan skeleton saat data biller dimuat', () => {
    // Arrange
    vi.mocked(billersApi.list).mockReturnValue(new Promise(() => {}))

    // Act
    renderEdit()

    // Assert
    expect(screen.getByRole('status', { name: 'Memuat data' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Simpan Biller' })).not.toBeInTheDocument()
  })

  it('mode ubah - error: menampilkan ErrorState dengan kode referensi', async () => {
    // Arrange
    vi.mocked(billersApi.list).mockRejectedValue(new ApiError(500, 'INTERNAL_ERROR', 'boom', [], 'req-42'))

    // Act
    renderEdit()

    // Assert
    expect(await screen.findByText('Terjadi gangguan di server')).toBeInTheDocument()
    expect(screen.getByText(/ref req-42/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Coba Lagi/ })).toBeInTheDocument()
  })

  it('mode ubah - biller tidak ada di katalog: menampilkan ErrorState', async () => {
    // Arrange
    vi.mocked(billersApi.list).mockResolvedValue(page([]))

    // Act
    renderEdit(99)

    // Assert
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Simpan Biller' })).not.toBeInTheDocument()
  })

  it('mode ubah - sukses: form terisi data biller dan mengirim update', async () => {
    // Arrange
    vi.mocked(billersApi.list).mockResolvedValue(page([netflix]))
    vi.mocked(billersApi.update).mockResolvedValue({ ...netflix, displayName: 'Netflix Premium' })
    renderEdit()
    expect(await screen.findByRole('heading', { name: 'Ubah Netflix' })).toBeInTheDocument()
    await retype(/Nama tampilan/, 'Netflix Premium')

    // Act
    await userEvent.click(screen.getByRole('button', { name: 'Simpan Biller' }))

    // Assert
    expect(await screen.findByText('Halaman lain')).toBeInTheDocument()
    expect(billersApi.update).toHaveBeenCalledWith(1, expect.objectContaining({ billerCode: 'NETFLIX', displayName: 'Netflix Premium', endpointUrl: netflix.endpointUrl }))
    expect(billersApi.create).not.toHaveBeenCalled()
    expect(screen.queryByRole('radiogroup', { name: 'Status awal' })).not.toBeInTheDocument()
  })

  // Bug terdokumentasi: normalizeMoneyInput menganggap "." sebagai pemisah ribuan, sehingga nilai API
  // "2500.00" yang dimuat ke form ubah terkirim kembali sebagai "250000.00". Hapus `.fails` setelah diperbaiki.
  it('mode ubah: fee dari API tidak berubah bila tidak disentuh', async () => {
    // Arrange
    vi.mocked(billersApi.list).mockResolvedValue(page([netflix]))
    vi.mocked(billersApi.update).mockResolvedValue(netflix)
    renderEdit()
    await screen.findByRole('heading', { name: 'Ubah Netflix' })

    // Act
    await userEvent.click(screen.getByRole('button', { name: 'Simpan Biller' }))

    // Assert
    await waitFor(() => expect(billersApi.update).toHaveBeenCalled())
    expect(billersApi.update).toHaveBeenCalledWith(1, expect.objectContaining({ fixedAmount: '54990.00', bniFee: '2500.00', merchantFee: '1000.00' }))
  })

  it('kelengkapan data: form baru belum tercentang, naik sesuai isian', async () => {
    // Arrange
    renderNew()
    const bar = screen.getByRole('progressbar', { name: 'Kelengkapan data' })
    const before = bar.getAttribute('aria-valuenow')
    const tickedBefore = screen.queryAllByLabelText('Lengkap').length

    // Act
    await fillValidForm()

    // Assert
    expect(before).toBe('0')
    expect(tickedBefore).toBe(0)
    expect(bar).toHaveAttribute('aria-valuenow', '4')
    expect(bar).toHaveAttribute('aria-valuemax', '4')
    expect(screen.getByText('Regex validator (opsional)')).toBeInTheDocument()
  })

  it('input nominal hanya menerima angka dan pemisah (huruf dan "e" dibuang)', async () => {
    // Arrange
    renderNew()
    const input = screen.getByLabelText(/Fee BNI/)

    // Act
    await userEvent.type(input, 'ab1e2.5x00,5')

    // Assert
    expect(input).toHaveValue('12.500,5')
  })

  it('status awal belum dipilih: ditolak sebelum request', async () => {
    // Arrange
    renderNew()
    await userEvent.type(screen.getByLabelText(/Nama tampilan/), 'Disney+ Hotstar')
    await userEvent.type(screen.getByLabelText(/Kode biller/), 'DISNEY')

    // Act
    await userEvent.click(screen.getByRole('button', { name: 'Simpan Biller' }))

    // Assert
    expect(screen.getByText('Pilih status awal')).toBeInTheDocument()
    expect(billersApi.create).not.toHaveBeenCalled()
  })
})
