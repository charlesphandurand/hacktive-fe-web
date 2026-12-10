import { getData } from '../lib/axios'
import type { Account, AccountStatus } from '../types/database.types'

export const accountsApi = {
  mine: (status?: AccountStatus) => getData<Account[]>('/accounts/me', status ? { status } : undefined),
  byId: (id: number) => getData<Account>(`/accounts/${id}`),
}
