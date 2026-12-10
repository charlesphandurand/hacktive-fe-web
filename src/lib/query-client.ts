import { MutationCache, QueryClient } from '@tanstack/react-query'
import { useUiStore } from '../stores/useUiStore'
import { toApiError } from './errors'

/** Mutation errors surface through the single global Toast (message + requestId from backend). */
export const queryClient = new QueryClient({
  mutationCache: new MutationCache({
    onError: (err, _vars, _ctx, mutation) => {
      if (mutation.meta?.silentError) return
      const e = toApiError(err)
      useUiStore.getState().pushToast({ tone: 'error', title: e.code, message: e.message, requestId: e.requestId })
    },
  }),
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      retry: (count, err) => {
        const status = toApiError(err).status
        return status >= 500 || status === 0 ? count < 2 : false
      },
    },
  },
})

declare module '@tanstack/react-query' {
  interface Register {
    mutationMeta: { silentError?: boolean }
  }
}
