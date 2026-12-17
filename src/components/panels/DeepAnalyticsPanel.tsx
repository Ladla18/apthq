import { useMemo, useState } from 'react'
import { useDashboard } from '../../context/DashboardContext'
import { useDeepAnalytics } from '../../hooks/useDeepAnalyticsQueries'
import {
  SEGMENT_IDS,
  buildDeepAnalyticsQuery,
  failedBrokers,
  formatCount,
  formatPercent,
  groupSegments,
  scopeLabel,
} from '../../lib/deepAnalytics'
import { rangeFromPreset, toIsoDateLocal } from '../../lib/dates'
import type { DeepAnalyticsFilters } from '../../types/deepAnalytics'
import { SegmentCard } from '../deepAnalytics/SegmentCard'
import { DateRangePicker } from '../ui/DateRangePicker'
import { SectionError } from '../ui/SectionState'
import { SkeletonGrid } from '../ui/Skeleton'
import { Badge, MetricCard, SectionHeader } from '../ui/Shared'

const inputClass =
  'h-8 rounded-lg border border-[var(--border2)] bg-[var(--s2)] px-2.5 text-xs text-[var(--text)] outline-none'

function initialFilters(): DeepAnalyticsFilters {
  return {
    mode: 'default',
    asOf: '',
    range: rangeFromPreset('7d'),
    strategyId: '',
    segments: [],
  }
}

function isDefaultFilters(f: DeepAnalyticsFilters): boolean {
  return f.mode === 'default' && !f.asOf && !f.strategyId.trim() && f.segments.length === 0
}

function FilterBar({
  draft,
  onChange,
  onApply,
  onReset,
  canReset,
  today,
  fetching,
}: {
  draft: DeepAnalyticsFilters
  onChange: (next: DeepAnalyticsFilters) => void
  onApply: () => void
  onReset: () => void
  canReset: boolean
  today: string
  fetching: boolean
}) {
  const futureAsOf = draft.mode === 'default' && draft.asOf > today
  const futureRange = draft.mode === 'range' && draft.range.end > today
  const invalid = futureAsOf || futureRange

  const toggleSegment = (id: string) =>
    onChange({
      ...draft,
      segments: draft.segments.includes(id)
        ? draft.segments.filter((s) => s !== id)
        : [...draft.segments, id],
    })

  return (
    <div className="mb-4 rounded-[var(--rlg)] border border-[var(--border2)] bg-[var(--s1)] p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-[0.7px] text-[var(--text3)]">
          Mode
        </span>
        <button
          type="button"
          className={`dp ${draft.mode === 'default' ? 'active' : ''}`}
          onClick={() => onChange({ ...draft, mode: 'default' })}
        >
          Standard windows
        </button>
        <button
          type="button"
          className={`dp ${draft.mode === 'range' ? 'active' : ''}`}
          onClick={() => onChange({ ...draft, mode: 'range' })}
        >
          Custom range
        </button>
        <button
          type="button"
          className="dp disabled:cursor-not-allowed disabled:opacity-40"
          disabled={!canReset}
          onClick={onReset}
          title="Back to standard windows with no filters"
        >
          Reset
        </button>

        {draft.mode === 'default' ? (
          <label className="flex items-center gap-1.5 text-[11px] text-[var(--text3)]">
            As of
            <input
              type="date"
              className={inputClass}
              value={draft.asOf}
              max={today}
              onChange={(e) => onChange({ ...draft, asOf: e.target.value })}
              aria-label="As of date (optional, defaults to today)"
            />
          </label>
        ) : (
          <DateRangePicker value={draft.range} onChange={(range) => onChange({ ...draft, range })} />
        )}

        <input
          type="text"
          className={`${inputClass} w-full sm:w-[220px]`}
          placeholder="Strategy ID (optional)"
          value={draft.strategyId}
          onChange={(e) => onChange({ ...draft, strategyId: e.target.value })}
          aria-label="Strategy ID filter"
        />

        <button
          type="button"
          className="act-btn act-btn-primary ml-auto"
          disabled={invalid || fetching}
          onClick={onApply}
        >
          {fetching ? 'Loading…' : 'Apply'}
        </button>
      </div>

      {(futureAsOf || futureRange) && (
        <p className="mt-2 mb-0 text-[11px] text-[var(--red)]" role="alert">
          Dates cannot be in the future.
        </p>
      )}
      {draft.mode === 'range' && (
        <p className="mt-2 mb-0 text-[11px] text-[var(--text3)]">
          Both days are included (IST). Only activity inside the range is counted, so L2, L3 and N5
          are not applicable.
        </p>
      )}

      <details className="mt-2.5">
        <summary className="cursor-pointer text-[11px] font-medium text-[var(--text2)]">
          Filter segments{draft.segments.length ? ` (${draft.segments.length} selected)` : ' (all shown)'}
        </summary>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {SEGMENT_IDS.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={draft.segments.includes(id)}
              className={`dp ${draft.segments.includes(id) ? 'active' : ''}`}
              onClick={() => toggleSegment(id)}
            >
              {id}
            </button>
          ))}
          {draft.segments.length > 0 && (
            <button type="button" className="dp" onClick={() => onChange({ ...draft, segments: [] })}>
              Clear
            </button>
          )}
        </div>
      </details>
    </div>
  )
}

export function DeepAnalyticsPanel() {
  const { broker, brokerLabel } = useDashboard()
  const [draft, setDraft] = useState<DeepAnalyticsFilters>(initialFilters)
  const [applied, setApplied] = useState<DeepAnalyticsFilters>(draft)
  const query = useMemo(() => buildDeepAnalyticsQuery(broker, applied), [broker, applied])
  const { data, error, isPending, isFetching, refetch } = useDeepAnalytics(query)

  const today = toIsoDateLocal(new Date())
  const groups = useMemo(() => (data ? groupSegments(data.segments) : []), [data])
  const failed = data ? failedBrokers(data.brokers) : []

  return (
    <section>
      <SectionHeader
        title="Deep Analytics — user segments"
        titleColor="var(--purple)"
        badge={<Badge variant="strat">{brokerLabel}</Badge>}
        lineColor="var(--pur-bd)"
      />

      <FilterBar
        draft={draft}
        onChange={setDraft}
        onApply={() => setApplied(draft)}
        onReset={() => {
          const fresh = initialFilters()
          setDraft(fresh)
          setApplied(fresh)
        }}
        canReset={!isDefaultFilters(draft) || !isDefaultFilters(applied)}
        today={today}
        fetching={isFetching}
      />

      {error && (
        <SectionError
          message={`Failed to load: ${error.message}`}
          onRetry={() => void refetch()}
        />
      )}

      {isPending && !error && <SkeletonGrid count={5} className="grid-kpi-5" />}

      {data && (
        <>
          {failed.length > 0 && (
            <div
              className="mb-3 rounded-[var(--rlg)] border border-[var(--amb-bd)] bg-[var(--amb-dim)] px-4 py-3 text-xs text-[var(--text2)]"
              role="status"
            >
              Partial data: {failed.join(', ')} did not respond and {failed.length === 1 ? 'is' : 'are'} not
              included in the totals.
            </div>
          )}

          <p className="mb-3 mt-0 text-[11px] text-[var(--text3)]">{scopeLabel(data)}</p>

          <div className="grid-kpi-5 mb-5">
            <MetricCard
              variant="base"
              label="Users in scope"
              value={formatCount(data.total_in_scope)}
              sub={`${Object.keys(data.brokers).length} broker(s) queried`}
            />
            {groups.map((group) => (
              <MetricCard
                key={group.id}
                variant={group.variant}
                label={group.label}
                value={formatCount(group.total)}
                sub={`${formatPercent(group.total, data.total_in_scope)} of users · ${group.hint}`}
              />
            ))}
          </div>

          {groups.map((group) => (
            <div key={group.id} className="mb-6">
              <div className="mb-2.5 flex flex-wrap items-baseline gap-2">
                <span className="text-xs font-semibold text-[var(--text)]">{group.label}</span>
                <span className="font-mono-dm text-[11px] text-[var(--text3)]">{group.hint}</span>
                <span className="text-[11px] text-[var(--text3)]">
                  {formatCount(group.total)} users
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 2xl:grid-cols-3">
                {group.segments.map((segment) => (
                  <SegmentCard
                    key={segment.id}
                    segment={segment}
                    totalInScope={data.total_in_scope}
                    variant={group.variant}
                  />
                ))}
              </div>
            </div>
          ))}
        </>
      )}
    </section>
  )
}
