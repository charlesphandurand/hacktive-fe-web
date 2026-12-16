// Test helpers: render a page with a fresh QueryClient + router + Toaster, and log in as a role.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { Toaster } from '../components/molecules/Feedback'
import { useAuthStore } from '../stores/useAuthStore'
import type { AdminRole } from '../types/database.types'

export function renderWithProviders(ui: ReactNode, { route = '/', path = '*' }: { route?: string; path?: string } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[route]}>
        <Routes>
          <Route path={path} element={ui} />
          <Route path="*" element={<p>Halaman lain</p>} />
        </Routes>
      </MemoryRouter>
      <Toaster />
    </QueryClientProvider>,
  )
}

export function loginAs(role: AdminRole) {
  useAuthStore.setState({
    accessToken: 'token-test',
    admin: { adminId: 1, username: 'tester', email: 'tester@bni.co.id', fullName: 'Tester', role, status: 'ACTIVE' },
  })
}
