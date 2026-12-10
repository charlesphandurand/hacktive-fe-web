import type { ReactNode } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { EmptyState } from '../components/ui/Feedback'
import { Card } from '../components/ui/Card'
import { can, type Permission } from '../lib/constants'
import { useAuthStore } from '../stores/useAuthStore'
import type { ActorType } from '../types/database.types'
import { ShieldAlert } from 'lucide-react'

/** Requires a session of the given actor type; otherwise sends to /login (or the actor's own area). */
export function ProtectedRoute({ actor }: { actor: ActorType }) {
  const token = useAuthStore((s) => s.accessToken)
  const actorType = useAuthStore((s) => s.actorType)
  const location = useLocation()
  if (!token || !actorType) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (actorType !== actor) return <Navigate to={actorType === 'ADMIN' ? '/admin' : '/app'} replace />
  return <Outlet />
}

/** RBAC gate per route (UI mirror of backend requireAdminRole; backend stays the authority). */
export function RoleGuard({ permission, children }: { permission: Permission; children: ReactNode }) {
  const role = useAuthStore((s) => s.admin?.role)
  if (!can(role, permission))
    return (
      <Card>
        <EmptyState icon={<ShieldAlert />} title="Akses ditolak" message={`Peran ${role ?? '-'} tidak memiliki izin untuk halaman ini.`} />
      </Card>
    )
  return <>{children}</>
}
