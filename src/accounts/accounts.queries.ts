import { useQuery } from '@tanstack/react-query'
import { accountsApi } from './accounts.api'

export function useMyAccounts() {
  return useQuery({ queryKey: ['accounts', 'me'], queryFn: () => accountsApi.mine() })
}
