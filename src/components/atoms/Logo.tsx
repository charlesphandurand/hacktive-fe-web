export function Logo({ subtitle }: { subtitle: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="text-2xl leading-6 font-extrabold tracking-[-1px] text-brand">wondr</span>
      <span className="flex flex-col">
        <span className="text-[13px] leading-4 font-extrabold text-ink">SubSync</span>
        <span className="text-[11px] leading-[14px] font-semibold text-muted">{subtitle}</span>
      </span>
    </div>
  )
}
