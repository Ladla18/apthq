import { useState } from 'react'
import {
  STRATEGY_TYPE_META,
  combinationLabel,
  combinationTypes,
  formatCount,
  formatPercent,
  percent,
  splitCombinations,
} from '../../lib/deepAnalytics'
import type { Combination } from '../../types/deepAnalytics'

/**
 * Exclusive strategy-type combinations for one segment (they add up to the segment count).
 * Shows the biggest few and folds the rest behind a toggle.
 */
export function CombinationList({
  combinations,
  total,
}: {
  combinations: Combination[]
  total: number
}) {
  const [expanded, setExpanded] = useState(false)
  const { visible, hidden, hiddenCount } = splitCombinations(combinations)
  const rows = expanded ? combinations : visible

  return (
    <div>
      <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
        {rows.map((combo) => (
          <li key={combo.key} className="text-[11px]">
            <div className="mb-0.5 flex items-center justify-between gap-2">
              <span className="flex min-w-0 items-center gap-1.5 text-[var(--text2)]">
                <span className="flex shrink-0 gap-0.5" aria-hidden>
                  {combinationTypes(combo.key).map((type) => (
                    <span
                      key={type}
                      className="h-[7px] w-[7px] rounded-full"
                      style={{ background: STRATEGY_TYPE_META[type].color }}
                    />
                  ))}
                </span>
                <span className="truncate" title={combinationLabel(combo.key)}>
                  {combinationLabel(combo.key)}
                </span>
              </span>
              <span className="shrink-0">
                <span className="font-mono-dm text-[var(--text)]">{formatCount(combo.count)}</span>
                <span className="ml-1.5 text-[var(--text3)]">{formatPercent(combo.count, total)}</span>
              </span>
            </div>
            <div className="h-1 w-full overflow-hidden rounded-full bg-[var(--s3)]">
              <div
                className="h-full rounded-full bg-[var(--purple)]"
                style={{ width: `${percent(combo.count, total)}%`, minWidth: 2 }}
              />
            </div>
          </li>
        ))}
      </ul>
      {hidden.length > 0 && (
        <button
          type="button"
          className="mt-2 cursor-pointer border-none bg-transparent p-0 text-[11px] font-medium text-[var(--purple)]"
          aria-expanded={expanded}
          onClick={() => setExpanded((v) => !v)}
        >
          {expanded
            ? 'Show top 5 only'
            : `Show all ${combinations.length} combinations (+${formatCount(hiddenCount)} users)`}
        </button>
      )}
    </div>
  )
}
