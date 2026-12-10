import { getData } from '../lib/axios'
import type { SchedulerStatus } from '../types/feature.types'

// ADMIN_OPS, ADMIN_BIZ, SUPER_ADMIN
export const schedulerApi = {
  status: () => getData<SchedulerStatus>('/admin/scheduler/status'),
}
