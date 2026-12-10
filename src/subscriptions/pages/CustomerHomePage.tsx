import { AlertTriangle, ArrowRight, TrendingUp } from 'lucide-react'
import { Link } from 'react-router-dom'
import { AccountsStrip } from '../../accounts/components/AccountsStrip'
import { PageHeader } from '../../components/layout/AppShell'
import { Badge } from '../../components/ui/Badge'
import { Card, CardHeader } from '../../components/ui/Card'
import { EmptyState, QueryState } from '../../components/ui/Feedback'
import { formatIDR, formatPercent } from '../../lib/money'
import { useUpcomingPreview } from '../../notifications/notifications.queries'
import { useAuthStore } from '../../stores/useAuthStore'

export default function CustomerHomePage() {
  const name = useAuthStore((s) => s.user?.fullName)
  const upcoming = useUpcomingPreview()
  return (
    <>
      <PageHeader title={`Halo, ${name?.split(' ')[0] ?? 'Nasabah'}`} subtitle="Ringkasan rekening dan tagihan langganan berikutnya." />
      <AccountsStrip />
      <Card>
        <CardHeader
          title="Tagihan mendatang"
          subtitle="Pratinjau pengingat sesuai pengaturan H-X Anda"
          action={
            <Link to="/app/calendar" className="flex items-center gap-1 text-[13px] font-bold text-brand-ink">
              Kalender <ArrowRight className="size-4" />
            </Link>
          }
        />
        <QueryState query={upcoming} isEmpty={(d) => d.items.length === 0} empty={<EmptyState title="Tidak ada tagihan dalam jendela pengingat" message="Atur jumlah hari pengingat di menu Notifikasi." />}>
          {(d) => (
            <ul className="divide-y divide-divider">
              {d.items.map((it) => (
                <li key={it.mandateId} className="flex flex-wrap items-center gap-3 px-5 py-3">
                  <Link to={`/app/subscriptions/${it.mandateId}`} className="min-w-0 flex-1">
                    <p className="truncate font-bold">{it.billerName}</p>
                    <p className="text-xs text-muted">Tanggal {it.billingCycleDay} · {formatIDR(it.estimatedAmount, 0)} + biaya {formatIDR(it.bniFee, 0)}</p>
                  </Link>
                  {it.priceHikeDetected && (
                    <Badge tone="brand">
                      <TrendingUp className="size-3" /> Naik {formatPercent(it.increasePercent)}
                    </Badge>
                  )}
                  {!it.balanceSufficient && (
                    <Badge tone="danger">
                      <AlertTriangle className="size-3" /> Saldo kurang
                    </Badge>
                  )}
                  <span className="text-base font-extrabold">{formatIDR(it.totalEstimated, 0)}</span>
                </li>
              ))}
            </ul>
          )}
        </QueryState>
      </Card>
    </>
  )
}
