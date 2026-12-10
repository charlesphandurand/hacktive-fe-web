import { CreditCard } from 'lucide-react'
import { StatusBadge } from '../../components/ui/Badge'
import { Card } from '../../components/ui/Card'
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/Feedback'
import { formatIDR } from '../../lib/money'
import { useMyAccounts } from '../accounts.queries'

/** Source-of-funds accounts (GET /accounts/me). */
export function AccountsStrip() {
  const q = useMyAccounts()
  if (q.isPending) return <Skeleton className="h-28 rounded-card" />
  if (q.isError)
    return (
      <Card>
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      </Card>
    )
  if (q.data.length === 0)
    return (
      <Card>
        <EmptyState icon={<CreditCard />} title="Belum ada rekening" message="Hubungi cabang BNI untuk membuka rekening sumber dana." />
      </Card>
    )
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {q.data.map((a) => (
        <Card key={a.accountId} className="relative overflow-hidden bg-ink p-5 text-white">
          <div className="pointer-events-none absolute -top-10 -right-10 size-32 rounded-full bg-brand/40" />
          <div className="relative flex items-start justify-between">
            <span className="text-xs font-semibold text-white/70">{a.accountType}</span>
            <StatusBadge status={a.status} />
          </div>
          <p className="relative mt-3 text-2xl font-extrabold">{formatIDR(a.balance)}</p>
          <p className="relative mt-1 font-mono text-sm tracking-widest text-white/80">{a.accountNumber.replace(/(\d{4})(?=\d)/g, '$1 ')}</p>
        </Card>
      ))}
    </div>
  )
}
