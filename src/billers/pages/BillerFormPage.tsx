import { toastSuccess } from '../../stores/useUiStore'
import { ArrowLeft, Check, CheckCircle2, Circle, Info, XCircle } from 'lucide-react'
import { useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { PageHeader } from '../../components/templates/AppShell'
import { Badge } from '../../components/atoms/Badge'
import { Button } from '../../components/atoms/Button'
import { Card } from '../../components/molecules/Card'
import { ErrorState, SkeletonBlock } from '../../components/molecules/Feedback'
import { Field, Input, Segmented, Select } from '../../components/molecules/Form'
import { cn } from '../../components/atoms/cn'
import { BILLER_CATEGORIES, CATEGORY_LABEL } from '../../lib/constants'
import { fieldErrors, zodFieldErrors } from '../../lib/errors'
import { addMoney, formatIDR, normalizeMoneyInput, toDecimal } from '../../lib/money'
import type { AdminBiller } from '../../types/database.types'
import { useBillerById, useSaveBiller } from '../billers.queries'
import { billerFormSchema, regexError, type BillerFormInput } from '../billers.schema'
import { useDraft } from '../../lib/useDraft'
import { BillerAvatar } from '../components/BillerAvatar'

/** Form state: a new biller starts with no status chosen, so the checklist only ticks what the admin filled. */
type FormState = Omit<BillerFormInput, 'status'> & { status: BillerFormInput['status'] | '' }

const EMPTY: FormState = {
  billerCode: '',
  displayName: '',
  category: 'STREAMING',
  billingNature: 'FIXED',
  fixedAmount: '',
  bniFee: '',
  merchantFee: '',
  regexValidator: '',
  endpointUrl: '',
  logoUrl: '',
  status: '',
}

// API money "2500.00" -> id-ID input "2500,00": normalizeMoneyInput reads "." as a thousands separator
const toMoneyInput = (v: string) => v.replace('.', ',')

function fromBiller(b: AdminBiller): FormState {
  return {
    billerCode: b.billerCode,
    displayName: b.displayName,
    category: b.category,
    billingNature: b.billingNature,
    fixedAmount: toMoneyInput(b.fixedAmount),
    bniFee: toMoneyInput(b.bniFee),
    merchantFee: toMoneyInput(b.merchantFee),
    regexValidator: b.regexValidator ?? '',
    endpointUrl: b.endpointUrl,
    logoUrl: b.logoUrl ?? '',
    status: b.status === 'MAINTENANCE' ? 'MAINTENANCE' : 'ACTIVE',
  }
}

function Section({ n, title, desc, children }: { n: number; title: string; desc: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 border-b border-divider p-4 sm:p-6 last:border-0">
      <div className="flex items-start gap-3">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-lime text-sm font-extrabold">{n}</span>
        <div>
          <h2 className="text-base font-bold">{title}</h2>
          <p className="text-xs text-muted">{desc}</p>
        </div>
      </div>
      {children}
    </section>
  )
}

function MoneyInput({ id, value, onChange, suffix, invalid }: { id: string; value: string; onChange: (v: string) => void; suffix?: string; invalid?: boolean }) {
  return (
    <div className="flex h-11 items-center rounded-xl bg-white ring-[1.5px] ring-inset ring-line focus-within:ring-teal aria-invalid:ring-brand" aria-invalid={invalid}>
      <span className="border-r border-line px-3 text-xs font-semibold text-muted">Rp</span>
      {/* Digits + id-ID separators only: blocks letters and the "e" exponent that type="number" would accept */}
      <input id={id} inputMode="decimal" autoComplete="off" value={value} onChange={(e) => onChange(e.target.value.replace(/[^\d.,]/g, ''))} className="h-full min-w-0 flex-1 bg-transparent px-3 text-sm font-semibold focus:outline-none" />
      {suffix && <span className="pr-3 text-xs text-muted">{suffix}</span>}
    </div>
  )
}

export default function BillerFormPage() {
  const { billerId } = useParams()
  const id = billerId ? Number(billerId) : null
  const existing = useBillerById(id)
  if (id !== null && existing.isPending) return <SkeletonBlock rows={8} />
  if (id !== null && (existing.isError || !existing.data)) return <ErrorState error={existing.error} onRetry={() => existing.refetch()} />
  return <BillerForm key={id ?? 'new'} existing={existing.data ?? null} />
}

function BillerForm({ existing }: { existing: AdminBiller | null }) {
  const navigate = useNavigate()
  // New biller = draft kept across navigation; edits always start from server data.
  const [form, setForm, clearDraft] = useDraft<FormState>(existing ? null : 'biller-form:new', () => (existing ? fromBiller(existing) : EMPTY))
  const [clientErrors, setErrors] = useState<Record<string, string>>({})
  const [regexSample, setRegexSample] = useState('')
  const save = useSaveBiller()
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm((f) => ({ ...f, [k]: v }))

  // Backend Zod `details` override client errors for the same field
  const errors = { ...clientErrors, ...(save.error ? fieldErrors(save.error) : {}) }

  // Live regex tester
  const regexState = useMemo(() => {
    if (!form.regexValidator) return { tone: 'neutral' as const, text: 'Tanpa regex: semua nomor diterima' }
    const err = regexError(form.regexValidator)
    if (err) return { tone: 'danger' as const, text: `Regex error: ${err}` }
    if (!regexSample) return { tone: 'neutral' as const, text: 'Ketik contoh nomor pelanggan untuk menguji' }
    return new RegExp(form.regexValidator).test(regexSample) ? { tone: 'success' as const, text: 'Cocok' } : { tone: 'danger' as const, text: 'Tidak cocok' }
  }, [form.regexValidator, regexSample])

  const bni = normalizeMoneyInput(form.bniFee) ?? '0'
  const merchant = normalizeMoneyInput(form.merchantFee) ?? '0'
  const fixed = normalizeMoneyInput(form.fixedAmount) ?? '0'

  const filledMoney = (v: string) => v.trim() !== '' && normalizeMoneyInput(v) !== null
  // Ticks only on what the admin actually filled; optional regex counts once it is typed.
  const checklist = [
    {
      label: 'Informasi biller',
      ok:
        form.displayName.trim().length >= 2 &&
        /^[A-Z0-9_]{3,30}$/.test(form.billerCode) &&
        (form.billingNature === 'DYNAMIC' || (filledMoney(form.fixedAmount) && toDecimal(fixed).gt(0))),
    },
    { label: 'Endpoint Direct API', ok: /^https?:\/\/.+/i.test(form.endpointUrl.trim()) },
    ...(form.regexValidator ? [{ label: 'Regex teruji', ok: regexState.tone === 'success' }] : []),
    { label: 'Skema fee', ok: filledMoney(form.bniFee) && filledMoney(form.merchantFee) },
    ...(existing ? [] : [{ label: 'Status awal', ok: form.status !== '' }]),
  ]
  const doneCount = checklist.filter((c) => c.ok).length

  const submit = (e: FormEvent) => {
    e.preventDefault()
    // DYNAMIC has no fixed amount input; the API still expects "0.00".
    const parsed = billerFormSchema.safeParse(form.billingNature === 'DYNAMIC' ? { ...form, fixedAmount: '0' } : form)
    if (!parsed.success) return setErrors(zodFieldErrors(parsed.error))
    setErrors({})
    const { status, ...body } = parsed.data
    save.mutate(
      { id: existing?.billerId, body, initialStatus: existing ? undefined : status },
      {
        onSuccess: (b) => {
          if (!existing) clearDraft()
          toastSuccess(existing ? 'Biller diperbarui' : 'Biller berhasil ditambahkan', `${b.displayName} (${b.billerCode}) tersimpan di katalog.`)
          navigate('/admin/billers')
        },
      },
    )
  }

  const errCount = Object.keys(errors).length

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <Link to="/admin/billers" className="flex w-fit items-center gap-1.5 text-xs font-bold text-muted hover:text-ink">
        <ArrowLeft className="size-3.5" /> Kembali ke Biller & Jadwal
      </Link>
      <PageHeader title={existing ? `Ubah ${existing.displayName}` : 'Tambah Biller Baru'} subtitle="Mitra Direct API untuk katalog nasabah" />

      {errCount > 0 && (
        <p role="alert" className="rounded-2xl bg-danger-soft p-3 text-sm font-semibold text-brand-ink">
          {errCount} field perlu diperbaiki sebelum biller bisa disimpan.
        </p>
      )}

      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <Card>
          <Section n={1} title="Informasi biller" desc="Identitas mitra yang tampil di katalog nasabah.">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Nama tampilan" required error={errors.displayName}>
                {(fid) => <Input id={fid} value={form.displayName} aria-invalid={Boolean(errors.displayName)} onChange={(e) => set('displayName', e.target.value)} placeholder="Disney+ Hotstar" />}
              </Field>
              <Field label="Kode biller" required error={errors.billerCode} hint="Huruf kapital, angka, underscore">
                {(fid) => <Input id={fid} className="font-mono uppercase" value={form.billerCode} aria-invalid={Boolean(errors.billerCode)} onChange={(e) => set('billerCode', e.target.value.toUpperCase())} placeholder="DISNEY_HOTSTAR" />}
              </Field>
              <Field label="Kategori" required>
                {(fid) => (
                  <Select id={fid} size="lg" value={form.category} onChange={(v) => v && set('category', v)} options={BILLER_CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABEL[c] }))} />
                )}
              </Field>
              <div className="flex flex-col gap-1.5">
                <span className="flex items-center gap-2 text-xs font-bold">
                  Jenis penagihan <code className="rounded bg-divider px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted">billing_nature</code>
                </span>
                <Segmented label="Jenis penagihan" value={form.billingNature} onChange={(v) => set('billingNature', v)} options={[{ value: 'FIXED', label: 'FIXED' }, { value: 'DYNAMIC', label: 'DYNAMIC' }]} />
              </div>
              {form.billingNature === 'FIXED' && (
                <Field label="Nominal tetap" required error={errors.fixedAmount}>
                  {(fid) => <MoneyInput id={fid} value={form.fixedAmount} onChange={(v) => set('fixedAmount', v)} suffix="/ bulan" invalid={Boolean(errors.fixedAmount)} />}
                </Field>
              )}
            </div>
            <p className="flex items-center gap-1.5 text-xs text-muted">
              <Info className="size-3.5" /> DYNAMIC (mis. PLN, PDAM): nominal resmi di-inquiry lewat Direct API sebelum H-X.
            </p>
          </Section>

          <Section n={2} title="Integrasi Direct API" desc="Endpoint mitra untuk inquiry tagihan dan eksekusi debet.">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Endpoint URL" required error={errors.endpointUrl}>
                {(fid) => <Input id={fid} className="font-mono text-xs" value={form.endpointUrl} aria-invalid={Boolean(errors.endpointUrl)} onChange={(e) => set('endpointUrl', e.target.value)} placeholder="https://sim-biller.bni.local/disney-hotstar/v1" />}
              </Field>
              <Field label="Logo URL" error={errors.logoUrl} hint="Opsional">
                {(fid) => <Input id={fid} className="font-mono text-xs" value={form.logoUrl} aria-invalid={Boolean(errors.logoUrl)} onChange={(e) => set('logoUrl', e.target.value)} placeholder="https://…/logo.png" />}
              </Field>
            </div>
          </Section>

          <Section n={3} title="Validasi ID pelanggan" desc="Aturan input yang dicek di aplikasi sebelum nasabah mengaktifkan mandat.">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Regex validator" error={errors.regexValidator}>
                {(fid) => <Input id={fid} className="font-mono" value={form.regexValidator ?? ''} aria-invalid={Boolean(errors.regexValidator)} onChange={(e) => set('regexValidator', e.target.value)} placeholder="^08[0-9]{8,11}$" />}
              </Field>
              <Field label="Uji regex" hint={undefined}>
                {(fid) => (
                  <div className="relative">
                    <Input id={fid} className="pr-28 font-mono" value={regexSample} onChange={(e) => setRegexSample(e.target.value)} placeholder="081234567890" />
                    <span className="absolute top-1/2 right-2 -translate-y-1/2">
                      <Badge tone={regexState.tone === 'success' ? 'success' : regexState.tone === 'danger' ? 'danger' : 'neutral'}>
                        {regexState.tone === 'success' && <Check className="size-3" />}
                        {regexState.tone === 'success' ? 'Cocok' : regexState.tone === 'danger' ? 'Gagal' : 'Uji'}
                      </Badge>
                    </span>
                  </div>
                )}
              </Field>
            </div>
            <p className={cn('text-xs font-semibold', regexState.tone === 'danger' ? 'text-brand-ink' : regexState.tone === 'success' ? 'text-success' : 'text-muted')}>{regexState.text}</p>
          </Section>

          <Section n={4} title="Skema fee & settlement" desc="Pembagian biaya admin untuk Fee-Based Income BNI.">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Fee BNI" required error={errors.bniFee}>
                {(fid) => <MoneyInput id={fid} value={form.bniFee} onChange={(v) => set('bniFee', v)} suffix="/ transaksi" invalid={Boolean(errors.bniFee)} />}
              </Field>
              <Field label="Fee merchant" required error={errors.merchantFee}>
                {(fid) => <MoneyInput id={fid} value={form.merchantFee} onChange={(v) => set('merchantFee', v)} suffix="/ transaksi" invalid={Boolean(errors.merchantFee)} />}
              </Field>
            </div>
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              {[
                ['Total fee / trx', formatIDR(addMoney(bni, merchant), 0)],
                ['FBI BNI / trx', formatIDR(bni, 0)],
                ['Tagihan nasabah', form.billingNature === 'FIXED' ? formatIDR(addMoney(fixed, bni), 0) : 'amount + fee BNI'],
              ].map(([k, v]) => (
                <div key={k} className="min-w-0 rounded-2xl bg-canvas p-2.5 sm:p-3">
                  <p className="text-[11px] leading-tight font-semibold text-muted">{k}</p>
                  <p className="text-sm leading-tight break-words font-extrabold sm:text-base">{v}</p>
                </div>
              ))}
            </div>
          </Section>

          {!existing && (
          <Section n={5} title="Status awal" desc="Bisa diubah kapan saja dari daftar biller (circuit breaker).">
            <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Status awal">
              {(
                [
                  ['ACTIVE', 'Aktif', 'Langsung tampil dan bisa didaftarkan nasabah'],
                  ['MAINTENANCE', 'Maintenance', 'Tersimpan, belum bisa didaftarkan nasabah'],
                ] as const
              ).map(([v, t, d]) => (
                <button
                  key={v}
                  type="button"
                  role="radio"
                  aria-checked={form.status === v}
                  onClick={() => set('status', v)}
                  className={cn('flex items-start gap-3 rounded-2xl p-3 text-left sm:p-4 ring-[1.5px] ring-inset', form.status === v ? 'bg-teal-soft ring-ink' : 'ring-line hover:bg-canvas')}
                >
                  {form.status === v ? <CheckCircle2 className="mt-0.5 size-4" /> : <Circle className="mt-0.5 size-4 text-subtle" />}
                  <span>
                    <span className="block text-sm font-bold">{t}</span>
                    <span className="block text-xs text-muted">{d}</span>
                  </span>
                </button>
              ))}
            </div>
            {errors.status && <p className="text-xs font-semibold text-brand-ink">{errors.status}</p>}
          </Section>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-divider p-4 sm:p-5">
            <span className="text-xs text-muted">
              Field bertanda <span className="text-brand">*</span> wajib diisi
            </span>
            <div className="flex w-full gap-2 sm:w-auto">
              <Button variant="secondary" onClick={() => navigate('/admin/billers')}>
                Batal
              </Button>
              <Button type="submit" className="flex-1 sm:flex-none" loading={save.isPending} icon={<Check className="size-4" />}>
                Simpan Biller
              </Button>
            </div>
          </div>
        </Card>

        {/* Right rail: preview + completeness */}
        <aside className="flex flex-col gap-4">
          <Card className="p-5">
            <h2 className="text-base font-bold">Pratinjau di katalog nasabah</h2>
            <p className="text-xs text-muted">Tampilan di aplikasi wondr setelah disimpan</p>
            <div className="mt-4 flex items-center gap-3 rounded-2xl p-3 ring-2 ring-teal">
              <BillerAvatar category={form.category} logoUrl={form.logoUrl || null} size={36} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold">{form.displayName || 'Nama biller'}</p>
                <p className="text-xs text-muted">
                  {form.billingNature === 'FIXED' ? `${formatIDR(fixed, 0)}/bln` : 'Nominal via inquiry'} · {form.billingNature === 'FIXED' ? 'Fixed' : 'Dynamic'}
                </p>
              </div>
              <Badge tone="lime">Baru</Badge>
            </div>
          </Card>
          <Card className="p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold">Kelengkapan data</h2>
              <Badge tone={doneCount === checklist.length ? 'success' : 'brand'}>
                {doneCount}/{checklist.length}
              </Badge>
            </div>
            <div
              role="progressbar"
              aria-label="Kelengkapan data"
              aria-valuemin={0}
              aria-valuemax={checklist.length}
              aria-valuenow={doneCount}
              className="mt-3 h-1.5 overflow-hidden rounded-full bg-track"
            >
              <div className="h-full rounded-full bg-success transition-[width] duration-300" style={{ width: `${(doneCount / checklist.length) * 100}%` }} />
            </div>
            <ul className="mt-3 flex flex-col gap-2.5">
              {checklist.map((c) => (
                <li key={c.label} className="flex items-start gap-2 text-sm font-semibold">
                  {c.ok ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-label="Lengkap" /> : <XCircle className="mt-0.5 size-4 shrink-0 text-brand-ink" aria-label="Belum lengkap" />}
                  <span className="min-w-0">{c.label}</span>
                </li>
              ))}
              {!form.regexValidator && (
                <li className="flex items-start gap-2 text-sm font-semibold text-muted">
                  <Circle className="mt-0.5 size-4 shrink-0 text-subtle" aria-hidden />
                  <span className="min-w-0">Regex validator (opsional)</span>
                </li>
              )}
            </ul>
          </Card>
          <p className="rounded-2xl bg-lime/40 p-4 text-xs text-ink-2">
            Biller berstatus Aktif langsung dibaca katalog nasabah lewat <code className="font-mono">GET /api/v1/billers</code>, tanpa redeploy backend.
          </p>
        </aside>
      </div>
    </form>
  )
}
