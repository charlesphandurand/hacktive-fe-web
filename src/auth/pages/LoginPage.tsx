import { ArrowRight, Building2, CalendarClock, Clock, Eye, EyeOff, Info, Lock, Mail, RefreshCw, ShieldCheck, User } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Segmented } from '../../components/ui/Form'
import { Logo } from '../../components/layout/Logo'
import { homePath } from '../../components/layout/nav'
import { toApiError, zodFieldErrors } from '../../lib/errors'
import { useAuthStore } from '../../stores/useAuthStore'
import { useAdminLogin, useCustomerLogin } from '../auth.queries'
import { adminLoginSchema, customerLoginSchema } from '../auth.schema'

type Mode = 'ADMIN' | 'CUSTOMER'

const FEATURES = [
  { icon: CalendarClock, color: 'bg-lime', title: 'Monitoring batch autodebet', desc: 'Success rate, SLA, dan volume harian secara real-time' },
  { icon: RefreshCw, color: 'bg-teal', title: 'Retry Queue & insiden biller', desc: 'Pulihkan transaksi gagal tanpa risiko debet ganda' },
  { icon: Building2, color: 'bg-brand-soft', title: 'Manajemen biller Direct API', desc: 'Tambah mitra baru tanpa redeploy backend' },
]

export default function LoginPage() {
  const [params] = useSearchParams()
  const [mode, setMode] = useState<Mode>(params.get('as') === 'customer' ? 'CUSTOMER' : 'ADMIN')
  const [identity, setIdentity] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const navigate = useNavigate()
  const actorType = useAuthStore((s) => s.actorType)
  const role = useAuthStore((s) => s.admin?.role)
  const token = useAuthStore((s) => s.accessToken)
  const adminLogin = useAdminLogin()
  const customerLogin = useCustomerLogin()
  const mutation = mode === 'ADMIN' ? adminLogin : customerLogin

  // Redirect only when idle: during a login mutation the onSuccess navigate handles it
  if (token && actorType && !mutation.isPending) return <Navigate to={homePath(actorType, role)} replace />

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (mode === 'ADMIN') {
      const parsed = adminLoginSchema.safeParse({ username: identity, password })
      if (!parsed.success) return setErrors(zodFieldErrors(parsed.error))
      setErrors({})
      adminLogin.mutate(parsed.data, { onSuccess: (r) => navigate(homePath('ADMIN', r.admin.role), { replace: true }) })
    } else {
      const parsed = customerLoginSchema.safeParse({ email: identity, password })
      if (!parsed.success) return setErrors(zodFieldErrors(parsed.error))
      setErrors({})
      customerLogin.mutate(parsed.data, { onSuccess: () => navigate('/app', { replace: true }) })
    }
  }

  const apiError = mutation.error ? toApiError(mutation.error) : null
  const idField = mode === 'ADMIN' ? 'username' : 'email'

  return (
    <div className="flex min-h-full">
      {/* Left hero (desktop) */}
      <section className="relative hidden w-1/2 flex-col overflow-hidden bg-teal-soft p-12 lg:flex">
        <div className="pointer-events-none absolute -top-24 -right-24 size-80 rounded-full bg-teal/30" />
        <div className="pointer-events-none absolute -right-10 -bottom-24 size-72 rounded-full bg-lime/50" />
        <Logo subtitle="Ops Portal" />
        <div className="relative mt-24 max-w-lg">
          <h1 className="text-4xl leading-tight font-extrabold tracking-tight text-ink">
            Satu portal untuk <span className="rounded-lg bg-lime px-2">autodebet</span> yang lancar setiap hari.
          </h1>
          <p className="mt-4 text-sm font-medium text-ink-2">Portal internal BNI untuk tim operasional dan bisnis: pantau batch harian, tangani transaksi gagal, dan kelola mitra biller.</p>
          <ul className="mt-8 flex flex-col gap-3">
            {FEATURES.map((f) => (
              <li key={f.title} className="flex items-center gap-3 rounded-2xl bg-white/80 p-3">
                <span className={`flex size-9 items-center justify-center rounded-tile ${f.color}`}>
                  <f.icon className="size-4" />
                </span>
                <span>
                  <span className="block text-sm font-bold">{f.title}</span>
                  <span className="block text-xs text-muted">{f.desc}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative mt-auto flex items-center gap-2 text-xs font-semibold text-muted">
          <ShieldCheck className="size-4" /> Portal internal BNI · akses terbatas untuk staf berwenang
        </p>
      </section>

      {/* Form */}
      <section className="flex flex-1 flex-col items-center justify-center bg-white px-5 py-10">
        <div className="mb-8 lg:hidden">
          <Logo subtitle="Ops Portal" />
        </div>
        <form onSubmit={submit} noValidate className="flex w-full max-w-sm flex-col gap-4">
          <div>
            <h2 className="text-2xl font-extrabold">{mode === 'ADMIN' ? 'Masuk ke Ops Portal' : 'Masuk ke wondr SubSync'}</h2>
            <p className="text-sm text-muted">{mode === 'ADMIN' ? 'Gunakan akun staf BNI yang terdaftar.' : 'Gunakan email akun wondr Anda.'}</p>
          </div>

          <Segmented
            label="Jenis akun"
            value={mode}
            onChange={(m) => {
              setMode(m)
              setErrors({})
              setIdentity('')
              mutation.reset()
            }}
            options={[
              { value: 'ADMIN', label: 'Staf BNI' },
              { value: 'CUSTOMER', label: 'Nasabah' },
            ]}
          />

          <label className="flex flex-col gap-1.5 text-xs font-bold">
            {mode === 'ADMIN' ? 'Username' : 'Email'}
            <span className="relative">
              {mode === 'ADMIN' ? <User className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-subtle" /> : <Mail className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-subtle" />}
              <input
                autoComplete={mode === 'ADMIN' ? 'username' : 'email'}
                type={mode === 'ADMIN' ? 'text' : 'email'}
                value={identity}
                onChange={(e) => setIdentity(e.target.value)}
                aria-invalid={Boolean(errors[idField])}
                placeholder={mode === 'ADMIN' ? 'budi.ops' : 'nama@email.com'}
                className="h-12 w-full rounded-xl pl-10 text-sm font-medium ring-[1.5px] ring-inset ring-line focus:ring-teal focus:outline-none aria-invalid:ring-brand"
              />
            </span>
            {errors[idField] && <span className="font-semibold text-brand-ink">{errors[idField]}</span>}
          </label>

          <label className="flex flex-col gap-1.5 text-xs font-bold">
            Kata sandi
            <span className="relative">
              <Lock className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-subtle" />
              <input
                autoComplete="current-password"
                type={showPw ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-invalid={Boolean(errors.password)}
                className="h-12 w-full rounded-xl pr-11 pl-10 text-sm font-medium ring-[1.5px] ring-inset ring-line focus:ring-teal focus:outline-none aria-invalid:ring-brand"
              />
              <button type="button" onClick={() => setShowPw((v) => !v)} aria-label={showPw ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'} className="absolute top-1/2 right-3 -translate-y-1/2 text-subtle hover:text-ink">
                {showPw ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </span>
            {errors.password && <span className="font-semibold text-brand-ink">{errors.password}</span>}
          </label>

          {params.get('expired') && !apiError && <p className="rounded-xl bg-warning-soft p-3 text-xs font-semibold text-warning">Sesi berakhir. Silakan masuk kembali.</p>}
          {apiError && (
            <p role="alert" className="rounded-xl bg-danger-soft p-3 text-xs font-semibold text-danger">
              {apiError.message}
              {apiError.requestId && <span className="block font-mono font-medium opacity-70">ref {apiError.requestId}</span>}
            </p>
          )}

          <Button type="submit" loading={mutation.isPending} className="h-12 w-full">
            Masuk <ArrowRight className="size-4" />
          </Button>

          {mode === 'ADMIN' ? (
            <p className="flex gap-2 rounded-xl bg-canvas p-3 text-xs text-ink-2">
              <Info className="size-4 shrink-0" /> Menu yang tampil mengikuti peran akun Anda: <b>ADMIN_OPS</b>, <b>ADMIN_BIZ</b>, atau <b>SUPER_ADMIN</b>.
            </p>
          ) : (
            <p className="flex gap-2 rounded-xl bg-canvas p-3 text-xs text-ink-2">
              <Info className="size-4 shrink-0" /> Pendaftaran langganan baru & verifikasi biometrik hanya tersedia di aplikasi wondr Mobile.
            </p>
          )}
          <p className="flex items-center justify-center gap-1.5 text-[11px] text-subtle">
            <Clock className="size-3.5" /> Sesi berakhir otomatis setelah 15 menit tidak aktif
          </p>
        </form>
      </section>
    </div>
  )
}
