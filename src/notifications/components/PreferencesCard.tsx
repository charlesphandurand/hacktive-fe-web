import { BellRing } from 'lucide-react'
import { Card, CardHeader } from '../../components/ui/Card'
import { ErrorState, Skeleton } from '../../components/ui/Feedback'
import { Select, Toggle } from '../../components/ui/Form'
import { usePreferences, useUpdatePreferences } from '../notifications.queries'

/** H-X reminder vs Silent Auto-Debit + price-hike alert (PUT /notifications/preferences, optimistic). */
export function PreferencesCard() {
  const prefs = usePreferences()
  const update = useUpdatePreferences()

  if (prefs.isPending) return <Skeleton className="h-36 rounded-card" />
  if (prefs.isError)
    return (
      <Card>
        <ErrorState error={prefs.error} onRetry={() => prefs.refetch()} />
      </Card>
    )

  const p = prefs.data
  const save = (patch: Partial<typeof p>) => update.mutate({ daysBefore: p.daysBefore, isEnabled: p.isEnabled, alertOnPriceHike: p.alertOnPriceHike, ...patch })

  return (
    <Card>
      <CardHeader title="Pengaturan pengingat" subtitle="Berlaku untuk semua langganan aktif" action={<BellRing className="size-5 text-muted" />} />
      <div className="grid gap-4 px-5 pb-5 md:grid-cols-3">
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-canvas p-4">
          <span>
            <span className="block text-sm font-bold">{p.isEnabled ? 'Pengingat H-X aktif' : 'Silent Auto-Debit'}</span>
            <span className="block text-xs text-muted">{p.isEnabled ? 'Notifikasi dikirim sebelum tanggal tagih' : 'Debet otomatis tanpa pengingat'}</span>
          </span>
          <Toggle label="Pengingat H-X" checked={p.isEnabled} onChange={(v) => save({ isEnabled: v })} />
        </div>
        <label className="flex items-center justify-between gap-3 rounded-2xl bg-canvas p-4">
          <span>
            <span className="block text-sm font-bold">Ingatkan H-</span>
            <span className="block text-xs text-muted">Hari sebelum jatuh tempo</span>
          </span>
          <Select
            aria-label="Hari sebelum jatuh tempo"
            disabled={!p.isEnabled}
            value={String(p.daysBefore)}
            onChange={(e) => save({ daysBefore: Number(e.target.value) })}
            options={Array.from({ length: 15 }, (_, i) => ({ value: String(i), label: i === 0 ? 'Hari-H' : `H-${i}` }))}
            className="w-28"
          />
        </label>
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-canvas p-4">
          <span>
            <span className="block text-sm font-bold">Peringatan kenaikan harga</span>
            <span className="block text-xs text-muted">Kabari jika tagihan naik dari bulan lalu</span>
          </span>
          <Toggle label="Peringatan kenaikan harga" checked={p.alertOnPriceHike} onChange={(v) => save({ alertOnPriceHike: v })} />
        </div>
      </div>
    </Card>
  )
}
