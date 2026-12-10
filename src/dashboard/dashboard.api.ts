import { getData } from '../lib/axios'
import type { BillerHealth, Incident, Overview, OverviewQuery } from './dashboard.types'

// All admin roles (BE: requireAdminRole('ADMIN_OPS', 'ADMIN_BIZ', 'SUPER_ADMIN'))
export const dashboardApi = {
  overview: (q: OverviewQuery) => getData<Overview>('/admin/dashboard/overview', q),
  billerHealth: () => getData<BillerHealth[]>('/admin/dashboard/biller-health'),
  incident: (billerId: number) => getData<Incident>(`/admin/dashboard/billers/${billerId}/incident`),
}
