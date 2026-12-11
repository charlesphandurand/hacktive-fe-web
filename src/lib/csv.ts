export type CsvCell = string | number | null | undefined

/** RFC-4180 CSV; cells starting with = + - @ are prefixed with ' (spreadsheet formula injection). */
export function toCsv(rows: CsvCell[][]): string {
  return rows
    .map((row) =>
      row
        .map((raw) => {
          const text = raw === null || raw === undefined ? '' : String(raw)
          const safe = typeof raw === 'string' && /^[=+\-@]/.test(text) ? `'${text}` : text
          return /[",\r\n;]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
        })
        .join(','),
    )
    .join('\r\n')
}

/** Triggers a browser download; BOM keeps Excel reading UTF-8 correctly. */
export function downloadFile(filename: string, content: string, mime: string): void {
  const url = URL.createObjectURL(new Blob(['\ufeff', content], { type: `${mime};charset=utf-8` }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
