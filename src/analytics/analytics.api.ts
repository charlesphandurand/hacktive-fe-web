import { getData, http } from '../lib/axios'
import type { BillerCategory } from '../types/database.types'
import type { BillerAnalytics, DateRangeQuery, FbiGranularity, FbiSummary, MandateKpis } from '../types/feature.types'

export const analyticsApi = {
  fbiSummary: (q: DateRangeQuery & { granularity: FbiGranularity }) => getData<FbiSummary>('/admin/analytics/fbi-summary', q),
  billers: (q: DateRangeQuery & { category?: BillerCategory }) => getData<BillerAnalytics>('/admin/analytics/billers', q),
  mandates: () => getData<MandateKpis>('/admin/analytics/mandates'),
  /** Raw CSV (text, not the JSON envelope). Errors still arrive as JSON text and are parsed by toApiError. */
  exportCsv: async (q: DateRangeQuery) => {
    const res = await http.get<string>('/admin/analytics/export', { params: { ...q, format: 'csv' }, responseType: 'text' })
    const disposition = String(res.headers['content-disposition'] ?? '')
    const filename = /filename="?([^"]+)"?/.exec(disposition)?.[1] ?? `fbi-export-${q.fromDate ?? ''}-${q.toDate ?? ''}.csv`
    return { filename, csv: res.data }
  },
}
