import { Bolt, Clapperboard, Cloud, Wifi } from 'lucide-react'
import { useState } from 'react'
import { CATEGORY_COLOR } from '../../lib/constants'
import type { BillerCategory } from '../../types/database.types'

const ICON = { STREAMING: Clapperboard, UTILITIES: Bolt, SAAS: Cloud, TELCO: Wifi }

/** Biller logo tile; falls back to a category-colored icon (Figma table rows). */
export function BillerAvatar({ category, logoUrl, size = 28 }: { category: BillerCategory; logoUrl?: string | null; size?: number }) {
  const [broken, setBroken] = useState(false)
  const Icon = ICON[category]
  if (logoUrl && !broken) {
    return <img src={logoUrl} alt="" width={size} height={size} onError={() => setBroken(true)} className="shrink-0 rounded-[10px] bg-divider object-cover" style={{ width: size, height: size }} />
  }
  return (
    <span className="flex shrink-0 items-center justify-center rounded-[10px]" style={{ width: size, height: size, backgroundColor: CATEGORY_COLOR[category] }} aria-hidden>
      <Icon className="size-[60%]" />
    </span>
  )
}
