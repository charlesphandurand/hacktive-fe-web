import { ShieldAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { Card } from '../components/molecules/Card'
import { EmptyState } from '../components/molecules/Feedback'
import { ROLE_LABEL, can, type Permission } from '../lib/constants'
import { useAuthStore } from '../stores/useAuthStore'

/** Requires an admin session; otherwise sends to /login. */
export function ProtectedRoute() {
  const token = useAuthStore((s) => s.accessToken)
  const admin = useAuthStore((s) => s.admin)
  const location = useLocation()
  if (!token || !admin) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return <Outlet />
}

/** RBAC gate per route (UI mirror of backend requireAdminRole; backend stays the authority). */
export function RoleGuard({ permission, children }: { permission: Permission; children: ReactNode }) {
  const role = useAuthStore((s) => s.admin?.role)
  if (!can(role, permission))
    return (
      <Card>
        <EmptyState
          icon={<ShieldAlert />}
          title="Halaman ini bukan untuk peran Anda"
          message={`Akun ${role ? ROLE_LABEL[role] : ''} tidak punya akses ke menu ini. Pilih menu lain di sidebar.`}
        />
      </Card>
    )
  return <>{children}</>
}
