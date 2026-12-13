import { KeyRound, Pencil, Plus, ShieldCheck, UserPlus } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { z } from 'zod'
import { PageHeader } from '../../components/templates/AppShell'
import { Badge } from '../../components/atoms/Badge'
import { Button } from '../../components/atoms/Button'
import { Card, CardHeader } from '../../components/molecules/Card'
import { DataTable, type Column } from '../../components/organisms/DataTable'
import { Field, Input, SearchInput, Select } from '../../components/molecules/Form'
import { RowMenu } from '../../components/molecules/Menu'
import { Modal } from '../../components/organisms/Overlay'
import { can, ROLE_LABEL } from '../../lib/constants'
import { formatDateWIB } from '../../lib/date'
import { fieldErrors, zodFieldErrors } from '../../lib/errors'
import { defaultPageSize } from '../../lib/pagination'
import { useAuthStore } from '../../stores/useAuthStore'
import { toastSuccess } from '../../stores/useUiStore'
import type { AdminRole, AdminStatus } from '../../types/database.types'
import type { AdminUserRow } from '../admin-users.api'
import { useAdminUsers, useChangePassword, useCreateAdminUser, useUpdateAdminUser, useUpdateMyProfile } from '../admin-users.queries'

// Mirrors hacktive-be-core src/admin-users/admin-users.model.ts (ADMIN_USERS, DATABASE_SCHEMA.md §3.2).
const ROLES: AdminRole[] = ['ADMIN_OPS', 'ADMIN_BIZ', 'SUPER_ADMIN']
const STATUS_LABEL: Record<AdminStatus, string> = { ACTIVE: 'Aktif', SUSPENDED: 'Ditangguhkan' }
const roleOptions = ROLES.map((r) => ({ value: r, label: ROLE_LABEL[r] }))
const statusOptions = (['ACTIVE', 'SUSPENDED'] as const).map((s) => ({ value: s, label: STATUS_LABEL[s] }))

const fullName = z.string().trim().min(1, 'Nama wajib diisi').max(100, 'Maksimal 100 karakter')
const email = z.string().trim().toLowerCase().email('Email tidak valid').max(100, 'Maksimal 100 karakter')
const password = z.string().min(8, 'Minimal 8 karakter').max(128, 'Maksimal 128 karakter')
const profileSchema = z.object({ fullName, email })
const passwordSchema = z
  .object({ currentPassword: password, newPassword: password, confirm: z.string() })
  .refine((v) => v.newPassword === v.confirm, { message: 'Konfirmasi tidak sama', path: ['confirm'] })
  .refine((v) => v.newPassword !== v.currentPassword, { message: 'Harus berbeda dari kata sandi saat ini', path: ['newPassword'] })
const createSchema = z.object({
  username: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, 'Minimal 3 karakter')
    .max(50, 'Maksimal 50 karakter')
    .regex(/^[a-z0-9._-]+$/, 'Hanya huruf, angka, titik, underscore, atau strip'),
  fullName,
  email,
  role: z.enum(['ADMIN_OPS', 'ADMIN_BIZ', 'SUPER_ADMIN'], { message: 'Pilih peran' }),
  password,
})

const initials = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('')

function MyProfileCard() {
  const admin = useAuthStore((s) => s.admin)!
  const [form, setForm] = useState({ fullName: admin.fullName, email: admin.email })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const save = useUpdateMyProfile()
  const dirty = form.fullName.trim() !== admin.fullName || form.email.trim().toLowerCase() !== admin.email

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const parsed = profileSchema.safeParse(form)
    if (!parsed.success) return setErrors(zodFieldErrors(parsed.error))
    setErrors({})
    save.mutate(parsed.data, { onSuccess: () => toastSuccess('Profil diperbarui'), onError: (err) => setErrors(fieldErrors(err)) })
  }

  return (
    <Card>
      <div className="flex items-center gap-3 px-5 pt-5">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-teal text-sm font-extrabold">{initials(admin.fullName)}</span>
        <div className="min-w-0">
          <p className="truncate text-base font-extrabold" title={admin.fullName}>{admin.fullName}</p>
          <p className="truncate text-xs font-semibold text-muted">@{admin.username}</p>
        </div>
        <Badge tone="info" className="ml-auto shrink-0">
          {ROLE_LABEL[admin.role]}
        </Badge>
      </div>
      <form onSubmit={submit} className="flex flex-col gap-4 p-5" noValidate>
        <Field label="Username" tag="USERNAME" hint="Tidak bisa diubah">
          {(id) => <Input id={id} value={admin.username} disabled />}
        </Field>
        <Field label="Nama lengkap" tag="FULL_NAME" required error={errors.fullName}>
          {(id) => <Input id={id} value={form.fullName} maxLength={100} onChange={(e) => setForm({ ...form, fullName: e.target.value })} aria-invalid={!!errors.fullName} />}
        </Field>
        <Field label="Email kantor" tag="EMAIL" required error={errors.email}>
          {(id) => <Input id={id} type="email" value={form.email} maxLength={100} onChange={(e) => setForm({ ...form, email: e.target.value })} aria-invalid={!!errors.email} />}
        </Field>
        <Button type="submit" className="self-end" disabled={!dirty} loading={save.isPending}>
          Simpan profil
        </Button>
      </form>
    </Card>
  )
}

function PasswordCard() {
  const empty = { currentPassword: '', newPassword: '', confirm: '' }
  const [form, setForm] = useState(empty)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const change = useChangePassword()

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const parsed = passwordSchema.safeParse(form)
    if (!parsed.success) return setErrors(zodFieldErrors(parsed.error))
    setErrors({})
    change.mutate({ currentPassword: parsed.data.currentPassword, newPassword: parsed.data.newPassword }, {
      onSuccess: () => {
        setForm(empty)
        toastSuccess('Kata sandi diganti', 'Gunakan kata sandi baru saat masuk berikutnya.')
      },
      onError: (err) => setErrors(fieldErrors(err)),
    })
  }

  const field = (key: keyof typeof empty, label: string, autoComplete: string) => (
    <Field label={label} required error={errors[key]}>
      {(id) => <Input id={id} type="password" autoComplete={autoComplete} maxLength={128} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} aria-invalid={!!errors[key]} />}
    </Field>
  )

  return (
    <Card>
      <CardHeader title="Ganti kata sandi" subtitle="Minimal 8 karakter" />
      <form onSubmit={submit} className="flex flex-col gap-4 px-5 pb-5" noValidate>
        {field('currentPassword', 'Kata sandi saat ini', 'current-password')}
        {field('newPassword', 'Kata sandi baru', 'new-password')}
        {field('confirm', 'Ulangi kata sandi baru', 'new-password')}
        <Button type="submit" variant="dark" className="self-end" icon={<KeyRound className="size-4" />} loading={change.isPending}>
          Ganti kata sandi
        </Button>
      </form>
    </Card>
  )
}

function CreateAdminModal({ onClose }: { onClose: () => void }) {
  const [form, setForm] = useState({ username: '', fullName: '', email: '', role: '' as AdminRole | '', password: '' })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const create = useCreateAdminUser()
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }))

  const submit = () => {
    const parsed = createSchema.safeParse(form)
    if (!parsed.success) return setErrors(zodFieldErrors(parsed.error))
    setErrors({})
    create.mutate(parsed.data, {
      onSuccess: (a) => {
        toastSuccess('Admin ditambahkan', `${a.fullName} (@${a.username}) bisa langsung masuk.`)
        onClose()
      },
      onError: (err) => setErrors(fieldErrors(err)),
    })
  }

  return (
    <Modal
      open
      onClose={onClose}
      icon={<UserPlus />}
      title="Tambah admin"
      subtitle="Akun staf BNI"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Batal
          </Button>
          <Button icon={<Plus className="size-4" />} loading={create.isPending} onClick={submit}>
            Tambah admin
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Username" tag="USERNAME" required error={errors.username} hint="3–50 karakter, huruf kecil">
          {(id) => <Input id={id} autoComplete="off" value={form.username} maxLength={50} onChange={(e) => set('username', e.target.value)} aria-invalid={!!errors.username} />}
        </Field>
        <Field label="Peran" tag="ROLE" required error={errors.role}>
          {(id) => <Select id={id} aria-label="Peran" value={form.role} onChange={(v) => set('role', v)} placeholder="Pilih peran" options={roleOptions} invalid={!!errors.role} />}
        </Field>
        <Field label="Nama lengkap" tag="FULL_NAME" required error={errors.fullName}>
          {(id) => <Input id={id} value={form.fullName} maxLength={100} onChange={(e) => set('fullName', e.target.value)} aria-invalid={!!errors.fullName} />}
        </Field>
        <Field label="Email kantor" tag="EMAIL" required error={errors.email}>
          {(id) => <Input id={id} type="email" value={form.email} maxLength={100} onChange={(e) => set('email', e.target.value)} aria-invalid={!!errors.email} />}
        </Field>
        <div className="sm:col-span-2">
          <Field label="Kata sandi awal" tag="PASSWORD_HASH" required error={errors.password} hint="8–128 karakter">
            {(id) => <Input id={id} type="password" autoComplete="new-password" value={form.password} maxLength={128} onChange={(e) => set('password', e.target.value)} aria-invalid={!!errors.password} />}
          </Field>
        </div>
      </div>
    </Modal>
  )
}

function EditAdminModal({ user, onClose }: { user: AdminUserRow; onClose: () => void }) {
  const [form, setForm] = useState({ fullName: user.fullName, role: user.role, status: user.status })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const update = useUpdateAdminUser()

  const submit = () => {
    const parsed = fullName.safeParse(form.fullName)
    if (!parsed.success) return setErrors({ fullName: parsed.error.issues[0].message })
    setErrors({})
    update.mutate(
      { id: user.adminId, ...form, fullName: parsed.data },
      { onSuccess: () => (toastSuccess('Admin diperbarui', `${parsed.data} · ${ROLE_LABEL[form.role]} · ${STATUS_LABEL[form.status]}`), onClose()), onError: (err) => setErrors(fieldErrors(err)) },
    )
  }

  return (
    <Modal
      open
      onClose={onClose}
      icon={<Pencil />}
      title={`Ubah ${user.fullName}`}
      subtitle={`@${user.username} · ${user.email}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Batal
          </Button>
          <Button loading={update.isPending} onClick={submit}>
            Simpan
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label="Nama lengkap" tag="FULL_NAME" required error={errors.fullName}>
          {(id) => <Input id={id} value={form.fullName} maxLength={100} onChange={(e) => setForm({ ...form, fullName: e.target.value })} aria-invalid={!!errors.fullName} />}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Peran" tag="ROLE" required>
            {(id) => <Select id={id} aria-label="Peran" value={form.role} onChange={(v) => v && setForm({ ...form, role: v })} options={roleOptions} />}
          </Field>
          <Field label="Status" tag="STATUS" required hint={form.status === 'SUSPENDED' ? 'Sesi aktif dicabut; tidak bisa masuk.' : undefined}>
            {(id) => <Select id={id} aria-label="Status" value={form.status} onChange={(v) => v && setForm({ ...form, status: v })} options={statusOptions} />}
          </Field>
        </div>
      </div>
    </Modal>
  )
}

function AdminUsersCard() {
  const me = useAuthStore((s) => s.admin?.adminId)
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(defaultPageSize)
  const [search, setSearch] = useState('')
  const [role, setRole] = useState<AdminRole | ''>('')
  const [status, setStatus] = useState<AdminStatus | ''>('')
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<AdminUserRow | null>(null)
  const query = useAdminUsers({ page, limit, search: search || undefined, role: role || undefined, status: status || undefined })

  const columns: Column<AdminUserRow>[] = [
    {
      key: 'admin',
      header: 'Admin',
      mobileHidden: true,
      sortValue: (u) => u.fullName,
      cell: (u) => (
        <div className="min-w-0">
          <p className="font-extrabold">
            {u.fullName}
            {u.adminId === me && <span className="ml-1.5 text-[11px] font-bold text-muted">(Anda)</span>}
          </p>
          <p className="text-[11px] font-medium text-muted">@{u.username}</p>
        </div>
      ),
    },
    { key: 'email', header: 'Email', cell: (u) => <span className="break-words md:whitespace-nowrap">{u.email}</span> },
    { key: 'role', header: 'Peran', sortValue: (u) => u.role, cell: (u) => ROLE_LABEL[u.role] },
    { key: 'status', header: 'Status', align: 'center', cell: (u) => <Badge tone={u.status === 'ACTIVE' ? 'success' : 'danger'} dot>{STATUS_LABEL[u.status]}</Badge> },
    { key: 'created', header: 'Dibuat', sortValue: (u) => u.createdAt, cell: (u) => formatDateWIB(u.createdAt) },
    {
      key: 'aksi',
      header: 'Aksi',
      align: 'center',
      mobileHidden: true,
      cell: (u) => (u.adminId === me ? null : <RowMenu label={`Aksi untuk ${u.fullName}`} items={[{ label: 'Ubah peran / status', icon: <Pencil />, onSelect: () => setEditing(u) }]} />),
    },
  ]
  const reset = () => setPage(1)

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto flex items-center gap-2 text-base font-bold">
          <ShieldCheck className="size-5" /> Pengguna admin
        </h2>
        <Button icon={<Plus className="size-4" />} onClick={() => setCreating(true)}>
          Tambah admin
        </Button>
      </div>
      <div className="flex flex-wrap gap-2">
        <SearchInput label="Cari admin" placeholder="Cari nama, username, email" onSearch={(q) => (setSearch(q), reset())} className="w-full sm:w-64" />
        <Select aria-label="Filter peran" className="w-[calc(50%-4px)] sm:w-44" value={role} onChange={(v) => (setRole(v), reset())} placeholder="Semua peran" options={roleOptions} />
        <Select aria-label="Filter status" className="w-[calc(50%-4px)] sm:w-40" value={status} onChange={(v) => (setStatus(v), reset())} placeholder="Semua status" options={statusOptions} />
      </div>
      <DataTable
        columns={columns}
        rows={query.data?.items}
        rowKey={(u) => u.adminId}
        isLoading={query.isPending}
        error={query.error}
        onRetry={() => query.refetch()}
        meta={query.data?.meta}
        onPageChange={setPage}
        onLimitChange={(n) => (setLimit(n), reset())}
        pageNoun="admin"
        mobileTitle={(u) => (
          <span>
            {u.fullName}
            {u.adminId === me && <span className="ml-1.5 text-[11px] font-bold text-muted">(Anda)</span>}
            <span className="block text-[11px] font-medium text-muted">@{u.username}</span>
          </span>
        )}
        mobileActions={(u) => (u.adminId === me ? null : <RowMenu label={`Aksi untuk ${u.fullName}`} items={[{ label: 'Ubah peran / status', icon: <Pencil />, onSelect: () => setEditing(u) }]} />)}
        empty={{ title: 'Tidak ada admin yang cocok', message: 'Ubah kata kunci atau filter.' }}
      />
      {creating && <CreateAdminModal onClose={() => setCreating(false)} />}
      {editing && <EditAdminModal user={editing} onClose={() => setEditing(null)} />}
    </div>
  )
}

export default function ProfilePage() {
  const role = useAuthStore((s) => s.admin?.role)
  const manage = can(role, 'users:manage')
  return (
    <>
      <PageHeader title="Profil & Pengguna" subtitle={manage ? 'Profil Anda dan akun admin' : 'Profil dan kata sandi'} />
      <div className={manage ? 'grid grid-cols-1 items-start gap-5 xl:grid-cols-[360px_minmax(0,1fr)]' : 'grid grid-cols-1 items-start gap-5 md:grid-cols-2'}>
        {/* Non-SUPER_ADMIN: `contents` lets both cards sit side by side in the 2-column grid. */}
        <div className={manage ? 'flex flex-col gap-5' : 'contents'}>
          <MyProfileCard />
          <PasswordCard />
        </div>
        {manage && <AdminUsersCard />}
      </div>
    </>
  )
}
