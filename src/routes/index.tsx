import { lazy, Suspense, type ReactNode } from 'react'
import { createBrowserRouter, Navigate } from 'react-router-dom'
import { AppShell } from '../components/layout/AppShell'
import { homePath } from '../components/layout/nav'
import { SkeletonBlock } from '../components/ui/Feedback'
import type { Permission } from '../lib/constants'
import { useAuthStore } from '../stores/useAuthStore'
import { ProtectedRoute, RoleGuard } from './guards'

const LoginPage = lazy(() => import('../auth/pages/LoginPage'))
const BatchPage = lazy(() => import('../transactions/pages/BatchPage'))
const RetryQueuePage = lazy(() => import('../transactions/pages/RetryQueuePage'))
const AuditPage = lazy(() => import('../transactions/pages/AuditPage'))
const MyTransactionsPage = lazy(() => import('../transactions/pages/MyTransactionsPage'))
const BillersPage = lazy(() => import('../billers/pages/BillersPage'))
const BillerFormPage = lazy(() => import('../billers/pages/BillerFormPage'))
const SchedulerPage = lazy(() => import('../scheduler/pages/SchedulerPage'))
const NotificationsPage = lazy(() => import('../notifications/pages/NotificationsPage'))
const AnalyticsPage = lazy(() => import('../analytics/pages/AnalyticsPage'))
const CustomerHomePage = lazy(() => import('../subscriptions/pages/CustomerHomePage'))
const SubscriptionsPage = lazy(() => import('../subscriptions/pages/SubscriptionsPage'))
const MandateDetailPage = lazy(() => import('../subscriptions/pages/MandateDetailPage'))
const CalendarPage = lazy(() => import('../subscriptions/pages/CalendarPage'))

const page = (el: ReactNode) => <Suspense fallback={<SkeletonBlock rows={6} />}>{el}</Suspense>
const guarded = (permission: Permission, el: ReactNode) => page(<RoleGuard permission={permission}>{el}</RoleGuard>)

function HomeRedirect() {
  const actorType = useAuthStore((s) => s.actorType)
  const role = useAuthStore((s) => s.admin?.role)
  return <Navigate to={homePath(actorType, role)} replace />
}

export const router = createBrowserRouter([
  { path: '/login', element: page(<LoginPage />) },
  {
    path: '/admin',
    element: <ProtectedRoute actor="ADMIN" />,
    children: [
      {
        element: <AppShell />,
        children: [
          { index: true, element: <HomeRedirect /> },
          { path: 'batch', element: guarded('transactions:ops', <BatchPage />) },
          { path: 'retry-queue', element: guarded('transactions:ops', <RetryQueuePage />) },
          { path: 'audit', element: guarded('transactions:ops', <AuditPage />) },
          { path: 'billers', element: guarded('billers:view', <BillersPage />) },
          { path: 'billers/new', element: guarded('billers:write', <BillerFormPage />) },
          { path: 'billers/:billerId/edit', element: guarded('billers:write', <BillerFormPage />) },
          { path: 'scheduler', element: guarded('scheduler:view', <SchedulerPage />) },
          { path: 'notifications', element: guarded('notifications:view', <NotificationsPage scope="admin" />) },
          { path: 'analytics', element: guarded('analytics:view', <AnalyticsPage />) },
        ],
      },
    ],
  },
  {
    path: '/app',
    element: <ProtectedRoute actor="CUSTOMER" />,
    children: [
      {
        element: <AppShell />,
        children: [
          { index: true, element: page(<CustomerHomePage />) },
          { path: 'subscriptions', element: page(<SubscriptionsPage />) },
          { path: 'subscriptions/:mandateId', element: page(<MandateDetailPage />) },
          { path: 'calendar', element: page(<CalendarPage />) },
          { path: 'transactions', element: page(<MyTransactionsPage />) },
          { path: 'notifications', element: page(<NotificationsPage scope="customer" />) },
        ],
      },
    ],
  },
  { path: '*', element: <HomeRedirect /> },
])
