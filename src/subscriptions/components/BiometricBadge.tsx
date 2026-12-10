import { Smartphone } from 'lucide-react'
import { Badge } from '../../components/ui/Badge'

/** Read-only: biometric consent is captured only in wondr Mobile; web never signs or enrolls. */
export function BiometricBadge({ verified }: { verified: boolean }) {
  return verified ? (
    <Badge tone="info">
      <Smartphone className="size-3" /> Terverifikasi via wondr Mobile
    </Badge>
  ) : (
    <Badge tone="warning">Menunggu verifikasi di wondr Mobile</Badge>
  )
}
