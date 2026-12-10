import { Send } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { z } from 'zod'
import { Button } from '../../components/ui/Button'
import { toastSuccess } from '../../stores/useUiStore'
import { Field, Input, Select, Textarea } from '../../components/ui/Form'
import { Modal } from '../../components/ui/Overlay'
import { NOTIFICATION_CATEGORIES } from '../../lib/constants'
import { zodFieldErrors } from '../../lib/errors'
import type { AdminSendTargetType } from '../../types/feature.types'
import { useSendNotification } from '../notifications.queries'

/** Mirrors adminSendNotificationSchema (hacktive-be-core/src/notifications/notifications.model.ts). */
const schema = z
  .object({
    targetType: z.enum(['CUSTOMER', 'ADMIN', 'ALL_CUSTOMERS', 'ALL_ADMINS']),
    targetId: z.string(),
    category: z.enum(['SUBSCRIPTION', 'TRANSACTION', 'SECURITY', 'OPERATIONS', 'SYSTEM', 'PROMO']),
    eventType: z.string().trim().min(2).max(50).regex(/^[A-Z0-9_]+$/, 'Huruf kapital, angka, underscore'),
    title: z.string().trim().min(1, 'Judul wajib diisi').max(150),
    body: z.string().trim().min(1, 'Isi wajib diisi').max(500),
    channel: z.enum(['IN_APP', 'PUSH', 'BOTH']),
  })
  .superRefine((v, ctx) => {
    if ((v.targetType === 'CUSTOMER' || v.targetType === 'ADMIN') && !/^[1-9]\d*$/.test(v.targetId)) {
      ctx.addIssue({ code: 'custom', path: ['targetId'], message: v.targetType === 'CUSTOMER' ? 'userId wajib angka positif' : 'adminId wajib angka positif' })
    }
  })

type Form = z.input<typeof schema>
const INITIAL: Form = { targetType: 'ALL_ADMINS', targetId: '', category: 'OPERATIONS', eventType: 'OPS_ANNOUNCEMENT', title: '', body: '', channel: 'IN_APP' }

const TARGETS: { value: AdminSendTargetType; label: string }[] = [
  { value: 'ALL_ADMINS', label: 'Semua admin' },
  { value: 'ADMIN', label: 'Satu admin (adminId)' },
  { value: 'ALL_CUSTOMERS', label: 'Semua nasabah' },
  { value: 'CUSTOMER', label: 'Satu nasabah (userId)' },
]

export function SendNotificationModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [form, setForm] = useState<Form>(INITIAL)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const send = useSendNotification()
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }))
  const needsId = form.targetType === 'CUSTOMER' || form.targetType === 'ADMIN'

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const p = schema.safeParse(form)
    if (!p.success) return setErrors(zodFieldErrors(p.error))
    setErrors({})
    const { targetId, ...rest } = p.data
    const id = needsId ? Number(targetId) : undefined
    send.mutate(
      { ...rest, userId: rest.targetType === 'CUSTOMER' ? id : undefined, adminId: rest.targetType === 'ADMIN' ? id : undefined },
      {
        onSuccess: (r) => {
          toastSuccess('Notifikasi terkirim', `${r.sentCount} dari ${r.recipientCount} penerima · ${r.deduplicatedCount} duplikat dilewati`)
          setForm(INITIAL)
          onClose()
        },
      },
    )
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      icon={<Send />}
      title="Kirim notifikasi operasional"
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Batal
          </Button>
          <Button type="submit" form="send-notif" loading={send.isPending} icon={<Send className="size-4" />}>
            Kirim
          </Button>
        </>
      }
    >
      <form id="send-notif" onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
        <Field label="Target" required>
          {(id) => <Select id={id} className="h-11 rounded-xl" value={form.targetType} onChange={(e) => set('targetType', e.target.value as AdminSendTargetType)} options={TARGETS} />}
        </Field>
        {needsId ? (
          <Field label={form.targetType === 'CUSTOMER' ? 'userId' : 'adminId'} required error={errors.targetId}>
            {(id) => <Input id={id} inputMode="numeric" value={form.targetId} aria-invalid={Boolean(errors.targetId)} onChange={(e) => set('targetId', e.target.value)} />}
          </Field>
        ) : (
          <div />
        )}
        <Field label="Kategori" required>
          {(id) => <Select id={id} className="h-11 rounded-xl" value={form.category} onChange={(e) => set('category', e.target.value as Form['category'])} options={NOTIFICATION_CATEGORIES.map((c) => ({ value: c, label: c }))} />}
        </Field>
        <Field label="Channel" required>
          {(id) => (
            <Select
              id={id}
              className="h-11 rounded-xl"
              value={form.channel}
              onChange={(e) => set('channel', e.target.value as Form['channel'])}
              options={[
                { value: 'IN_APP', label: 'In-app' },
                { value: 'PUSH', label: 'Push' },
                { value: 'BOTH', label: 'In-app + Push' },
              ]}
            />
          )}
        </Field>
        <Field label="Event type" tag="event_type" required error={errors.eventType}>
          {(id) => <Input id={id} className="font-mono uppercase" value={form.eventType} aria-invalid={Boolean(errors.eventType)} onChange={(e) => set('eventType', e.target.value.toUpperCase())} />}
        </Field>
        <Field label="Judul" required error={errors.title}>
          {(id) => <Input id={id} maxLength={150} value={form.title} aria-invalid={Boolean(errors.title)} onChange={(e) => set('title', e.target.value)} />}
        </Field>
        <div className="sm:col-span-2">
          <Field label="Isi pesan" required error={errors.body} hint={`${form.body.length}/500`}>
            {(id) => <Textarea id={id} maxLength={500} value={form.body} aria-invalid={Boolean(errors.body)} onChange={(e) => set('body', e.target.value)} />}
          </Field>
        </div>
      </form>
    </Modal>
  )
}
