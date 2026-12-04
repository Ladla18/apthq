import { useDashboard } from '../../context/DashboardContext'
import { fmt, fmtTurnover } from '../../lib/format'
import { SkeletonLine } from '../ui/Skeleton'

export function PriorityBanner() {
  const { sections, loading } = useDashboard()
  const main = sections.mainActivity.data

  const items = [
    { label: 'Live orders', value: fmt(main?.live_orders_today), sub: 'Executed today' },
    { label: 'Active traders', value: fmt(main?.active_live_traders), sub: 'Online with live strategies' },
    { label: 'Strategies running', value: fmt(main?.live_strategies_running), sub: 'With open orders' },
    { label: 'Options turnover', value: fmtTurnover(main?.options_turnover_cr), sub: '₹ Crore' },
    { label: 'Profitable users', value: fmt(main?.profitable_users), sub: 'Positive P&L' },
  ]

  return (
    <section aria-label="Live priority metrics" className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-5">
      {items.map((item) => (
        <article key={item.label} className="card c-live">
          <div className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--text3)]">{item.label}</div>
          {loading && !main ? (
            <SkeletonLine className="my-2 h-7 w-16" />
          ) : (
            <div className="mt-1.5 font-mono-dm text-[22px] font-semibold tracking-tight text-[var(--text)]">
              {item.value}
            </div>
          )}
          <div className="mt-1 text-[11px] text-[var(--text3)]">{item.sub}</div>
        </article>
      ))}
    </section>
  )
}
