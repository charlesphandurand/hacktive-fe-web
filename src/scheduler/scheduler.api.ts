import { getData, sendData } from '../lib/axios'
import type { DebitBatchSummary, ReminderBatchSummary, SchedulerStatus } from '../types/feature.types'

const body = (targetDate?: string) => (targetDate ? { targetDate } : {})

export const schedulerApi = {
  status: () => getData<SchedulerStatus>('/admin/scheduler/status'),
  runReminders: (targetDate?: string) => sendData<ReminderBatchSummary>('post', '/admin/scheduler/run-reminders', body(targetDate)),
  runDebits: (targetDate?: string) => sendData<DebitBatchSummary>('post', '/admin/scheduler/run-debits', body(targetDate)),
}
