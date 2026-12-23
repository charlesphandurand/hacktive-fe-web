import { ArrowRight, Building2, CalendarClock, Clock, Eye, EyeOff, Info, Lock, RefreshCw, ShieldCheck, User } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router'
import { Button } from '../../components/atoms/Button'
import { Logo } from '../../components/atoms/Logo'
import { homePath } from '../../components/templates/nav'
import { describeError, zodFieldErrors } from '../../lib/errors'
import { useAuthStore } from '../../stores/useAuthStore'
import { useAdminLogin } from '../auth.queries'
import { adminLoginSchema } from '../auth.schema'

const FEATURES = [
  { icon: CalendarClock, color: 'bg-lime', title: 'Monitoring batch autodebet', desc: 'Success rate, SLA, dan volume harian secara real-time' },
  { icon: RefreshCw, color: 'bg-teal', title: 'Retry Queue & insiden biller', desc: 'Pulihkan transaksi gagal tanpa risiko debet ganda' },
  { icon: Building2, color: 'bg-brand-soft', title: 'Manajemen biller Direct API', desc: 'Tambah mitra baru tanpa redeploy backend' },
]

export default function LoginPage() {
  const [params] = useSearchParams()
  const [identity, setIdentity] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const navigate = useNavigate()
  const role = useAuthStore((s) => s.admin?.role)
  const mutation = useAdminLogin()

  // Redirect only when idle: during a login mutation the onSuccess navigate handles it
  if (role && !mutation.isPending) return <Navigate to={homePath(role)} replace />

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const parsed = adminLoginSchema.safeParse({ username: identity, password })
    if (!parsed.success) return setErrors(zodFieldErrors(parsed.error))
    setErrors({})
    mutation.mutate(parsed.data, { onSuccess: (r) => navigate(homePath(r.admin.role), { replace: true }) })
  }

  const apiError = mutation.error ? describeError(mutation.error) : null
  const idField = 'username'

  return (
    <main className="flex min-h-full">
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
            <h2 className="text-2xl font-extrabold">Masuk ke Ops Portal</h2>
            <p className="text-sm text-muted">Gunakan akun staf BNI yang terdaftar.</p>
          </div>


          <label className="flex flex-col gap-1.5 text-xs font-bold">
            Username
            <span className="relative">
              <User className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-subtle" />
              <input
                name="username"
                autoComplete="username"
                type="text"
                value={identity}
                onChange={(e) => setIdentity(e.target.value)}
                aria-invalid={Boolean(errors[idField])}
                placeholder="contoh: budi.ops"
                className="h-12 w-full rounded-xl pl-10 text-sm font-medium ring-[1.5px] ring-inset ring-line focus:ring-teal focus:outline-none aria-invalid:ring-brand"
              />
            </span>
            {errors[idField] && <span className="font-semibold text-brand-ink">{errors[idField]}</span>}
          </label>

          <div className="flex flex-col gap-1.5 text-xs font-bold">
            <label htmlFor="password">Kata sandi</label>
            <span className="relative">
              <Lock className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-subtle" />
              <input
                id="password"
                name="password"
                autoComplete="current-password"
                type={showPw ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-invalid={Boolean(errors.password)}
                className="h-12 w-full rounded-xl pr-11 pl-10 text-sm font-medium ring-[1.5px] ring-inset ring-line focus:ring-teal focus:outline-none aria-invalid:ring-brand"
              />
              <button type="button" onClick={() => setShowPw((v) => !v)} aria-label={showPw ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'} className="absolute top-1/2 right-2 -translate-y-1/2 p-1 text-subtle hover:text-ink">
                {showPw ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </span>
            {errors.password && <span className="font-semibold text-brand-ink">{errors.password}</span>}
          </div>

          {params.get('expired') && !apiError && <p className="rounded-xl bg-warning-soft p-3 text-xs font-semibold text-warning">Sesi berakhir. Silakan masuk kembali.</p>}
          {apiError && (
            <p role="alert" className="rounded-xl bg-danger-soft p-3 text-xs font-semibold text-danger">
              <span className="block">{apiError.title}</span>
              <span className="block font-medium">{apiError.hint}</span>
              {apiError.requestId && <span className="block font-mono font-medium opacity-70">ref {apiError.requestId}</span>}
            </p>
          )}

          <Button type="submit" loading={mutation.isPending} className="h-12 w-full">
            Masuk <ArrowRight className="size-4" />
          </Button>

          <p className="flex gap-2 rounded-xl bg-canvas p-3 text-xs text-ink-2">
              <Info className="size-4 shrink-0" />
              <span>Menu yang tampil menyesuaikan peran akun Anda (Operasional, Bisnis, atau Super Admin).</span>
            </p>
          <p className="flex items-center justify-center gap-1.5 text-[11px] text-muted">
            <Clock className="size-3.5" /> Sesi berakhir otomatis setelah 15 menit tidak aktif
          </p>
        </form>
      </section>
    </main>
  )
}
