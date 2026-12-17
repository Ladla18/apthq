import { formatCount, formatPercent, percent } from '../../lib/deepAnalytics'

export interface DistributionPart {
  key: string
  label: string
  value: number
  color: string
}

/** One stacked bar plus a legend. Bar widths are relative to `total`, so any segment size reads the same. */
export function DistributionBar({
  parts,
  total,
  label,
}: {
  parts: DistributionPart[]
  total: number
  label: string
}) {
  const shown = parts.filter((p) => p.value > 0)
  return (
    <div>
      <div
        role="img"
        aria-label={`${label}: ${shown.map((p) => `${p.label} ${p.value}`).join(', ')}`}
        className="flex h-2 w-full overflow-hidden rounded-full bg-[var(--s3)]"
      >
        {shown.map((p) => (
          <div
            key={p.key}
            title={`${p.label}: ${formatCount(p.value)} (${formatPercent(p.value, total)})`}
            style={{ width: `${percent(p.value, total)}%`, background: p.color, minWidth: 3 }}
          />
        ))}
      </div>
      <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1">
        {shown.map((p) => (
          <span key={p.key} className="flex items-center gap-1 text-[11px] text-[var(--text2)]">
            <span className="h-[7px] w-[7px] rounded-full" style={{ background: p.color }} />
            {p.label}
            <span className="font-mono-dm text-[var(--text)]">{formatCount(p.value)}</span>
            <span className="text-[var(--text3)]">{formatPercent(p.value, total)}</span>
          </span>
        ))}
      </div>
    </div>
  )
}
