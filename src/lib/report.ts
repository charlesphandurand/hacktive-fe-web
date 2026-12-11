import { downloadFile, toCsv, type CsvCell } from './csv'
import { formatDateTimeWIB } from './date'
import { formatIDR, formatNumber, formatPercent } from './money'

/** How a column is shown in Excel/PDF. CSV always keeps the raw value. */
export type ColumnKind = 'text' | 'number' | 'idr' | 'percent'

export interface ReportSection {
  title: string
  columns: { label: string; kind?: ColumnKind }[]
  rows: CsvCell[][]
}

export interface Report {
  title: string
  /** e.g. "1 Des 2026 – 7 Des 2026 · Semua kategori" */
  subtitle: string
  /** Without extension. */
  filename: string
  printedBy: string
  sections: ReportSection[]
}

const BRAND = '#f15a24'

const esc = (v: unknown) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

function display(v: CsvCell, kind: ColumnKind = 'text'): string {
  if (v === null || v === undefined || v === '') return '—'
  if (kind === 'number') return formatNumber(Number(v))
  if (kind === 'idr') return formatIDR(String(v), 0)
  if (kind === 'percent') return formatPercent(String(v))
  return String(v)
}

const footerText = (r: Report, at: string) => `Dicetak oleh ${r.printedBy} · ${at} · wondr SubSync Ops Portal`

export function exportCsv(r: Report): void {
  const at = formatDateTimeWIB(new Date())
  const rows: CsvCell[][] = [['wondr SubSync', r.title], ['Periode', r.subtitle], ['Dicetak oleh', r.printedBy], ['Dicetak pada', at]]
  for (const s of r.sections) rows.push([], [s.title], s.columns.map((c) => c.label), ...s.rows)
  downloadFile(`${r.filename}.csv`, toCsv(rows), 'text/csv')
}

function tables(r: Report, excel: boolean): string {
  return r.sections
    .map((s) => {
      const head = s.columns.map((c) => `<th class="${c.kind && c.kind !== 'text' ? 'num' : ''}">${esc(c.label)}</th>`).join('')
      const body = s.rows
        .map(
          (row) =>
            `<tr>${s.columns
              .map((c, i) => {
                const numeric = c.kind && c.kind !== 'text'
                // x:num keeps the cell numeric in Excel while showing the formatted text.
                const xnum = excel && numeric && row[i] !== null && row[i] !== '' ? ` x:num="${esc(row[i])}"` : ''
                return `<td class="${numeric ? 'num' : ''}"${xnum}>${esc(display(row[i], c.kind))}</td>`
              })
              .join('')}</tr>`,
        )
        .join('')
      const span = s.columns.length
      return `<table><tr><td colspan="${span}" class="section">${esc(s.title)}</td></tr><tr>${head}</tr>${body}</table>`
    })
    .join(excel ? '<br/>' : '')
}

const STYLE = `
  body { font-family: 'Plus Jakarta Sans', Arial, sans-serif; color: #0e0e0e; font-size: 11px; margin: 0; }
  .logo { color: ${BRAND}; font-size: 22px; font-weight: 800; letter-spacing: -1px; }
  .brand-sub { font-size: 11px; font-weight: 700; color: #343434; }
  .title { font-size: 16px; font-weight: 800; margin: 0; }
  .muted { color: #676767; font-weight: 600; }
  table { border-collapse: collapse; width: 100%; margin-top: 14px; }
  th { background: #f9f9f9; color: #676767; font-size: 10px; text-transform: uppercase; letter-spacing: .4px; text-align: left; padding: 6px 8px; border-bottom: 1px solid #e4e4e4; }
  td { padding: 6px 8px; border-bottom: 1px solid #f0f0f0; }
  td.section { font-size: 12px; font-weight: 800; border: 0; padding: 0 0 4px; }
  .num { text-align: right; }
`

export function exportXls(r: Report): void {
  const at = formatDateTimeWIB(new Date())
  const cols = Math.max(...r.sections.map((s) => s.columns.length), 2)
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8"/>
<!--[if gte mso 9]><xml><x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet><x:Name>Laporan</x:Name><x:WorksheetOptions><x:DisplayGridlines/></x:WorksheetOptions></x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook></xml><![endif]-->
<style>${STYLE}</style></head><body>
<table>
<tr><td colspan="${cols}"><span class="logo">wondr</span> <span class="brand-sub">SubSync · Ops Portal</span></td></tr>
<tr><td colspan="${cols}" class="title">${esc(r.title)}</td></tr>
<tr><td colspan="${cols}" class="muted">${esc(r.subtitle)}</td></tr>
</table>
${tables(r, true)}
<table><tr><td colspan="${cols}" class="muted">${esc(footerText(r, at))}</td></tr></table>
</body></html>`
  downloadFile(`${r.filename}.xls`, html, 'application/vnd.ms-excel')
}

/** Prints through a hidden iframe; the browser dialog offers "Simpan sebagai PDF". */
export function exportPdf(r: Report): void {
  const at = formatDateTimeWIB(new Date())
  const frame = document.createElement('iframe')
  frame.setAttribute('aria-hidden', 'true')
  frame.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0'
  document.body.appendChild(frame)
  const doc = frame.contentDocument!
  doc.open()
  doc.write(`<!doctype html><html><head><meta charset="utf-8"/><title>${esc(r.filename)}</title><style>${STYLE}
  @page { size: A4; margin: 14mm 12mm 18mm; }
  * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid ${BRAND}; padding-bottom: 10px; }
  footer { position: fixed; bottom: 0; left: 0; right: 0; display: flex; justify-content: space-between; font-size: 9px; color: #676767; border-top: 1px solid #e4e4e4; padding-top: 4px; }
  table:not(.page) tr { page-break-inside: avoid; }
  table.page, table.page > tbody > tr > td { margin: 0; padding: 0; border: 0; }
  .spacer { height: 10mm; border: 0; }
  </style></head><body>
  <header><div><span class="logo">wondr</span> <span class="brand-sub">SubSync · Ops Portal</span></div>
  <div style="text-align:right"><p class="title">${esc(r.title)}</p><span class="muted">${esc(r.subtitle)}</span></div></header>
  <!-- The repeating tfoot spacer keeps rows from running under the fixed footer on every page. -->
  <table class="page"><tbody><tr><td>${tables(r, false)}</td></tr></tbody><tfoot><tr><td class="spacer"></td></tr></tfoot></table>
  <footer><span>Dicetak oleh <b>${esc(r.printedBy)}</b></span><span>${esc(at)}</span></footer>
  </body></html>`)
  doc.close()
  const win = frame.contentWindow!
  win.onafterprint = () => frame.remove()
  // Give the iframe a tick to lay out before opening the print dialog.
  setTimeout(() => {
    win.focus()
    win.print()
  }, 50)
}
