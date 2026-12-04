import { useDashboard } from '../../context/DashboardContext'
import { PeriodFilters } from '../layout/Layout'
import { LiveTradingSection } from '../analytics/LiveTradingSection'
import { PaperTradingSection } from '../analytics/PaperTradingSection'
import { PriorityBanner } from '../analytics/PriorityBanner'
import { StrategiesSection } from '../analytics/StrategiesSection'
import { UsersSection } from '../analytics/UsersSection'

export function AnalyticsPanel() {
  const { brokerLabel, dateRange, activePreset } = useDashboard()
  const period =
    activePreset === '7d'
      ? 'Last 7 days'
      : activePreset === '30d'
        ? 'Last 30 days'
        : activePreset === '90d'
          ? 'Last 90 days'
          : activePreset === 'ytd'
            ? 'Year to date'
            : `${dateRange.start} – ${dateRange.end}`

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--text3)]">Overview</p>
          <h1 className="mt-1 text-[26px] font-semibold tracking-tight text-[var(--text)]">Analytics</h1>
          <p className="mt-1 text-sm text-[var(--text2)]">
            {brokerLabel}
            <span className="px-1.5 text-[var(--text3)]">/</span>
            {period}
          </p>
        </div>
      </header>

      <section className="rounded-[var(--rlg)] border border-[var(--border)] bg-[var(--s1)] px-3 py-3 sm:px-4">
        <PeriodFilters />
      </section>

      <PriorityBanner />

      <div className="flex flex-col gap-2">
        <UsersSection />
        <LiveTradingSection />
        <PaperTradingSection />
        <StrategiesSection />
      </div>
    </div>
  )
}
