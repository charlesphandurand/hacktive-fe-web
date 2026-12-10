import { ChevronRight, Repeat, Smartphone } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { PageHeader } from '../../components/layout/AppShell'
import { StatusBadge } from '../../components/ui/Badge'
import { Card } from '../../components/ui/Card'
import { QueryState, Skeleton } from '../../components/ui/Feedback'
import { Segmented, Select } from '../../components/ui/Form'
import { BILLER_CATEGORIES, CATEGORY_LABEL } from '../../lib/constants'
import { formatIDR } from '../../lib/money'
import { BillerAvatar } from '../../billers/components/BillerAvatar'
import type { BillerCategory, MandateStatus } from '../../types/database.types'
import { BiometricBadge } from '../components/BiometricBadge'
import { useMandates } from '../subscriptions.queries'

export default function SubscriptionsPage() {
  const [status, setStatus] = useState<MandateStatus | 'ALL'>('ALL')
  const [category, setCategory] = useState<BillerCategory | ''>('')
  const query = useMandates({ status: status === 'ALL' ? undefined : status, category: category || undefined })

  return (
    <>
      <PageHeader title="Langganan Saya" subtitle="Mandat autodebet aktif, dijeda, dan berhenti." />
      <p className="flex items-start gap-2 rounded-2xl bg-teal-soft p-3 text-xs font-semibold text-ink-2">
        <Smartphone className="size-4 shrink-0" /> Langganan baru didaftarkan & diotorisasi biometrik lewat aplikasi wondr Mobile. Di web Anda bisa memantau, menjeda, atau menghentikan langganan.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <Segmented
          label="Status mandat"
          value={status}
          onChange={setStatus}
          options={[
            { value: 'ALL', label: 'Semua' },
            { value: 'ACTIVE', label: 'Aktif' },
            { value: 'PAUSED', label: 'Dijeda' },
            { value: 'TERMINATED', label: 'Berhenti' },
          ]}
        />
        <Select aria-label="Filter kategori" value={category} onChange={(e) => setCategory(e.target.value as BillerCategory | '')} placeholder="Semua kategori" options={BILLER_CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABEL[c] }))} className="w-auto" />
      </div>
      <QueryState
        query={query}
        isEmpty={(d) => d.length === 0}
        loading={
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-40 rounded-card" />
            ))}
          </div>
        }
        empty={
          <Card className="flex flex-col items-center gap-2 p-10 text-center">
            <Repeat className="size-8 text-muted" />
            <p className="font-bold">Belum ada langganan</p>
            <p className="text-xs text-muted">Daftarkan langganan pertama Anda melalui aplikasi wondr Mobile.</p>
          </Card>
        }
      >
        {(mandates) => (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {mandates.map((m) => (
              <Link key={m.mandateId} to={`/app/subscriptions/${m.mandateId}`} className="group">
                <Card className="flex h-full flex-col gap-3 p-4 transition group-hover:ring-2 group-hover:ring-teal">
                  <div className="flex items-center gap-3">
                    <BillerAvatar category={m.category} size={40} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold">{m.billerName}</p>
                      <p className="text-xs text-muted">
                        {CATEGORY_LABEL[m.category]} · {m.customerRefNumber}
                      </p>
                    </div>
                    <ChevronRight className="size-4 text-subtle" />
                  </div>
                  <div className="flex items-end justify-between">
                    <div>
                      <p className="text-[11px] font-semibold text-muted">Estimasi tagihan · tgl {m.billingCycleDay}</p>
                      <p className="text-xl font-extrabold">{formatIDR(m.estimatedTotal, 0)}</p>
                      <p className="text-[11px] text-muted">termasuk biaya {formatIDR(m.bniFee, 0)}</p>
                    </div>
                    <StatusBadge status={m.status} />
                  </div>
                  <BiometricBadge verified={m.isBiometricVerified} />
                </Card>
              </Link>
            ))}
          </div>
        )}
      </QueryState>
    </>
  )
}
