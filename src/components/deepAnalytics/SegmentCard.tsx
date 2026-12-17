import {
  PNL_META,
  SEGMENT_INFO,
  SEGMENT_INFO_RANGE,
  STRATEGY_TYPE_META,
  STRATEGY_TYPE_ORDER,
  formatCount,
  formatPercent,
  hasPnlSplit,
  hasStrategyMix,
} from '../../lib/deepAnalytics'
import type { DeepSegment } from '../../types/deepAnalytics'
import { InfoTip } from '../ui/InfoTip'
import { SubLabel } from '../ui/Shared'
import { CombinationList } from './CombinationList'
import { DistributionBar, type DistributionPart } from './DistributionBar'

const CARD_CLASS = {
  live: 'c-live',
  prac: 'c-prac',
  base: 'c-base',
  user: 'c-user',
} as const

export function SegmentCard({
  segment,
  totalInScope,
  variant,
  isRange = false,
}: {
  segment: DeepSegment
  totalInScope: number
  variant: keyof typeof CARD_CLASS
  isRange?: boolean
}) {
  const info = (isRange && SEGMENT_INFO_RANGE[segment.id]) || SEGMENT_INFO[segment.id]
  const showPnl = segment.applicable && segment.count > 0 && hasPnlSplit(segment)
  const showMix = segment.applicable && segment.count > 0 && hasStrategyMix(segment)

  const pnlParts: DistributionPart[] = (
    ['profitable', 'loss_or_flat', 'no_trades'] as const
  ).map((key) => ({
    key,
    label: PNL_META[key].label,
    value: segment.pnl_split[key],
    color: PNL_META[key].color,
  }))

  const typeChips = STRATEGY_TYPE_ORDER.map((type) => ({
    type,
    count: segment.type_counts[type] ?? 0,
  })).filter((t) => t.count > 0)

  return (
    <div className={`card ${CARD_CLASS[variant]} ${segment.applicable ? '' : 'opacity-60'}`}>
      <div className="mb-2 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1 font-mono-dm text-[11px] font-semibold text-[var(--text3)]">
            {segment.id}
            {info && (
              <InfoTip label={`About ${segment.id}`}>{info}</InfoTip>
            )}
          </div>
          <div className="text-[12px] font-medium leading-snug text-[var(--text)]">{segment.name}</div>
        </div>
        <div className="shrink-0 text-right">
          <div className="font-mono-dm text-xl font-semibold tracking-tight text-[var(--text)]">
            {segment.applicable ? formatCount(segment.count) : '—'}
          </div>
          {segment.applicable && (
            <div className="text-[11px] text-[var(--text3)]">
              {formatPercent(segment.count, totalInScope)} of users
            </div>
          )}
        </div>
      </div>

      {!segment.applicable && (
        <p className="m-0 text-[11px] text-[var(--text3)]">Needs a custom range longer than 14 days.</p>
      )}
      {segment.applicable && segment.count === 0 && (
        <p className="m-0 text-[11px] text-[var(--text3)]">No users in this segment.</p>
      )}

      {showPnl && (
        <div className="mt-3">
          <SubLabel>Profit split</SubLabel>
          <DistributionBar parts={pnlParts} total={segment.count} label="Profit split" />
        </div>
      )}

      {showMix && (
        <div className="mt-3">
          <SubLabel>Strategy mix</SubLabel>
          <CombinationList combinations={segment.combinations} total={segment.count} />
          <div className="mt-2.5 flex flex-wrap gap-1.5" aria-label="Users with each strategy type">
            {typeChips.map(({ type, count }) => (
              <span key={type} className="pill pill-gray" title="A user can have several types">
                <span
                  className="h-[7px] w-[7px] rounded-full"
                  style={{ background: STRATEGY_TYPE_META[type].color }}
                />
                {STRATEGY_TYPE_META[type].label}
                <span className="font-mono-dm">{formatCount(count)}</span>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
