import { getData } from '../lib/axios'
import type { BillerHealth, Incident, Overview, OverviewQuery } from './dashboard.types'

// All admin roles (BE: requireAdminRole('ADMIN_OPS', 'ADMIN_BIZ', 'SUPER_ADMIN'))
export const dashboardApi = {
  overview: (q: OverviewQuery, signal?: AbortSignal) => getData<Overview>('/admin/dashboard/overview', q, signal),
  billerHealth: (signal?: AbortSignal) => getData<BillerHealth[]>('/admin/dashboard/biller-health', undefined, signal),
  incident: (billerId: number, signal?: AbortSignal) => getData<Incident>(`/admin/dashboard/billers/${billerId}/incident`, undefined, signal),
}
