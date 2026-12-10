import { ReceiptText } from 'lucide-react'
import { StatusBadge } from '../../components/ui/Badge'
import { QueryState } from '../../components/ui/Feedback'
import { Modal } from '../../components/ui/Overlay'
import { CATEGORY_LABEL } from '../../lib/constants'
import { formatDateTimeWIB } from '../../lib/date'
import { formatIDR } from '../../lib/money'
import { useReceipt } from '../transactions.queries'

/** E-Receipt for a customer transaction (GET /transactions/:id/receipt). */
export function ReceiptModal({ transactionId, onClose }: { transactionId: number | null; onClose: () => void }) {
  const query = useReceipt(transactionId)
  return (
    <Modal open={transactionId !== null} onClose={onClose} icon={<ReceiptText />} title="E-Receipt Autodebet" subtitle={`ID transaksi #${transactionId ?? ''}`}>
      <QueryState query={query}>
        {(r) => (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col items-center gap-2 rounded-2xl bg-teal-soft p-5 text-center">
              <StatusBadge status={r.status} />
              <p className="text-3xl font-extrabold">{formatIDR(r.totalDebited)}</p>
              <p className="text-xs text-muted">{formatDateTimeWIB(r.executedAt)}</p>
            </div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
              {(
                [
                  ['Biller', `${r.billerName ?? '—'}${r.category ? ` · ${CATEGORY_LABEL[r.category]}` : ''}`],
                  ['No. pelanggan', r.customerRefNumber ?? '—'],
                  ['Rekening', `${r.accountNumber ?? '—'} (${r.accountType ?? '—'})`],
                  ['Siklus tagih', r.billingCycleDay ? `Tanggal ${r.billingCycleDay}` : '—'],
                  ['Nominal tagihan', formatIDR(r.amount)],
                  ['Biaya admin', formatIDR(r.feeAmount)],
                  ['Total didebet', formatIDR(r.totalDebited)],
                  ['Kode respons', r.responseCode ?? '—'],
                ] as const
              ).map(([k, v]) => (
                <div key={k}>
                  <dt className="text-[11px] font-semibold text-muted">{k}</dt>
                  <dd className="font-bold break-words">{v}</dd>
                </div>
              ))}
            </dl>
            {r.failureReason && <p className="rounded-xl bg-danger-soft p-3 text-xs font-semibold text-danger">{r.failureReason}</p>}
            <p className="rounded-xl bg-canvas p-3 font-mono text-[11px] break-all text-muted">Idempotency key: {r.idempotencyKey}</p>
          </div>
        )}
      </QueryState>
    </Modal>
  )
}
