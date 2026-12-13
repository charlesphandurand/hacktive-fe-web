import { lazy, Suspense, type ReactNode } from 'react'
import { createBrowserRouter, Navigate } from 'react-router-dom'
import { AppShell } from '../components/templates/AppShell'
import { homePath } from '../components/templates/nav'
import { SkeletonBlock } from '../components/molecules/Feedback'
import type { Permission } from '../lib/constants'
import { useAuthStore } from '../stores/useAuthStore'
import { ProtectedRoute, RoleGuard } from './guards'

const LoginPage = lazy(() => import('../auth/pages/LoginPage'))
const BatchPage = lazy(() => import('../transactions/pages/BatchPage'))
const RetryQueuePage = lazy(() => import('../transactions/pages/RetryQueuePage'))
const BillersPage = lazy(() => import('../billers/pages/BillersPage'))
const BillerFormPage = lazy(() => import('../billers/pages/BillerFormPage'))
const IncidentPage = lazy(() => import('../dashboard/pages/IncidentPage'))
const ProfilePage = lazy(() => import('../admin-users/pages/ProfilePage'))

const page = (el: ReactNode) => <Suspense fallback={<SkeletonBlock rows={6} />}>{el}</Suspense>
const guarded = (permission: Permission, el: ReactNode) => page(<RoleGuard permission={permission}>{el}</RoleGuard>)

function HomeRedirect() {
  const role = useAuthStore((s) => s.admin?.role)
  return <Navigate to={homePath(role)} replace />
}

export const router = createBrowserRouter([
  { path: '/login', element: page(<LoginPage />) },
  {
    path: '/admin',
    element: <ProtectedRoute />,
    children: [
      {
        element: <AppShell />,
        children: [
          { index: true, element: <HomeRedirect /> },
          { path: 'batch', element: guarded('dashboard:view', <BatchPage />) },
          { path: 'retry-queue', element: guarded('transactions:ops', <RetryQueuePage />) },
          { path: 'billers', element: guarded('billers:view', <BillersPage />) },
          { path: 'billers/new', element: guarded('billers:write', <BillerFormPage />) },
          { path: 'billers/:billerId/edit', element: guarded('billers:write', <BillerFormPage />) },
          { path: 'incidents', element: guarded('dashboard:view', <IncidentPage />) },
          // Every admin role: own profile + password; SUPER_ADMIN also manages admin users.
          { path: 'profile', element: page(<ProfilePage />) },
        ],
      },
    ],
  },
  { path: '*', element: <HomeRedirect /> },
])
