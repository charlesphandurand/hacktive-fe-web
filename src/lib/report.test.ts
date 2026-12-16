import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { downloadFile } from './csv'
import { exportCsv, exportPdf, exportXls, type Report } from './report'

vi.mock('./csv', async (importOriginal) => ({ ...(await importOriginal<typeof import('./csv')>()), downloadFile: vi.fn() }))

const report: Report = {
  title: 'Laporan <FBI>',
  subtitle: '1 Des 2026 – 7 Des 2026 · Semua kategori',
  filename: 'fbi-2026-12',
  printedBy: 'Tester',
  sections: [
    {
      title: 'Top Biller',
      columns: [{ label: 'Biller' }, { label: 'Transaksi', kind: 'number' }, { label: 'Fee', kind: 'idr' }, { label: 'Sukses', kind: 'percent' }],
      rows: [
        ['=PLN', 1204, '2500.00', '98.50'],
        ['PDAM', null, '', null],
      ],
    },
  ],
}

describe('report', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout'] })
    vi.setSystemTime(new Date('2026-12-16T03:30:00Z'))
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.mocked(downloadFile).mockClear()
    document.body.innerHTML = ''
  })

  it('exportCsv mengunduh CSV dengan header laporan, nilai mentah, dan pengaman formula', () => {
    // Arrange
    const r = report

    // Act
    exportCsv(r)

    // Assert
    const [filename, content, mime] = vi.mocked(downloadFile).mock.calls[0]
    expect(filename).toBe('fbi-2026-12.csv')
    expect(mime).toBe('text/csv')
    expect(content).toContain('Dicetak pada,"16 Des 2026, 10.30 WIB"')
    expect(content).toContain('Biller,Transaksi,Fee,Sukses')
    expect(content).toContain("'=PLN,1204,2500.00,98.50")
  })

  it('exportXls memformat angka/rupiah/persen, menandai x:num, dan meng-escape HTML', () => {
    // Arrange
    const r = report

    // Act
    exportXls(r)

    // Assert
    const [filename, html, mime] = vi.mocked(downloadFile).mock.calls[0]
    expect(filename).toBe('fbi-2026-12.xls')
    expect(mime).toBe('application/vnd.ms-excel')
    expect(html).toContain('Laporan &lt;FBI&gt;')
    expect(html).toContain('x:num="2500.00">Rp 2.500<')
    expect(html).toContain('>1.204<')
    expect(html).toContain('>98,50%<')
    expect(html).toContain('>—<')
    expect(html).toContain('Dicetak oleh Tester · 16 Des 2026, 10.30 WIB')
  })

  it('exportPdf menulis laporan ke iframe tersembunyi lalu membuka dialog cetak', () => {
    // Arrange
    const r = report

    // Act
    exportPdf(r)
    const frame = document.querySelector('iframe')!
    const print = vi.fn()
    frame.contentWindow!.print = print
    frame.contentWindow!.focus = vi.fn() // jsdom has no window.focus(); silences "Not implemented"
    vi.advanceTimersByTime(50)

    // Assert
    expect(frame).toHaveAttribute('aria-hidden', 'true')
    expect(frame.contentDocument!.title).toBe('fbi-2026-12')
    expect(frame.contentDocument!.body.textContent).toContain('Top Biller')
    expect(print).toHaveBeenCalledOnce()
    expect(downloadFile).not.toHaveBeenCalled()
  })

  it('exportPdf menghapus iframe setelah selesai mencetak', () => {
    // Arrange
    exportPdf(report)
    const frame = document.querySelector('iframe')!

    // Act
    frame.contentWindow!.onafterprint!(new Event('afterprint'))

    // Assert
    expect(document.querySelector('iframe')).toBeNull()
  })
})
