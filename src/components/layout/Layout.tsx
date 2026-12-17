import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import {
  Activity,
  Bug,
  ChartNoAxesColumn,
  Images,
  LayoutDashboard,
  LogIn,
  Menu,
  MessagesSquare,
  Palette,
  Server,
  Stethoscope,
  Wrench,
  type LucideIcon,
} from 'lucide-react'
import { useDashboard } from '../../context/DashboardContext'
import { useTheme } from '../../hooks/useTheme'
import type { MainTab, PeriodPreset } from '../../types/dashboard'
import { LiveDot } from '../ui/Shared'
import { BrokerSelect } from '../ui/BrokerSelect'
import { DateRangePicker } from '../ui/DateRangePicker'

const NAV: { label: string; items: { id: MainTab; label: string; icon: LucideIcon }[] }[] = [
  { label: 'Overview', items: [{ id: 'analytics', label: 'Analytics', icon: LayoutDashboard }] },
  {
    label: 'Platform',
    items: [
      { id: 'tech', label: 'Tech & System', icon: Server },
      { id: 'healthcheck', label: 'Health Check', icon: Activity },
      { id: 'healthcheckv3', label: 'Health Check v3', icon: Stethoscope },
    ],
  },
  {
    label: 'Brand',
    items: [
      { id: 'brandconfig', label: 'Brand Config', icon: Palette },
      { id: 'brandmedia', label: 'Brand Media', icon: Images },
    ],
  },
  {
    label: 'Operations',
    items: [
      { id: 'hqops', label: 'HQ Ops', icon: Wrench },
      { id: 'debugstrategy', label: 'Debug Strategy', icon: Bug },
      { id: 'internalredirect', label: 'Internal Redirect', icon: LogIn },
      { id: 'deepanalytics', label: 'Deep Analytics', icon: ChartNoAxesColumn },
      { id: 'chattickets', label: 'Chat Tickets', icon: MessagesSquare },
    ],
  },
]

const NAV_ITEMS = NAV.flatMap((group) => group.items)

export function pageTitle(tab: MainTab): string {
  return NAV_ITEMS.find((item) => item.id === tab)?.label ?? 'Apt HQ'
}

const PRESETS: { id: PeriodPreset; label: string }[] = [
  { id: '7d', label: '7 days' },
  { id: '30d', label: '30 days' },
  { id: '90d', label: '90 days' },
  { id: 'ytd', label: 'Year to date' },
]

export function PeriodFilters() {
  const {
    activePreset,
    setPeriodPreset,
    dateRange,
    setDateRange,
    clearPreset,
    exportCsv,
  } = useDashboard()

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="w-full text-[11px] font-semibold uppercase tracking-[0.7px] text-[var(--text3)] sm:w-auto">
        Period
      </span>
      {PRESETS.map((p) => (
        <button
          key={p.id}
          type="button"
          className={`dp ${activePreset === p.id ? 'active' : ''}`}
          onClick={() => setPeriodPreset(p.id)}
        >
          {p.label}
        </button>
      ))}
      <DateRangePicker
        value={dateRange}
        onChange={(range) => {
          setDateRange(range)
          clearPreset()
        }}
      />
      <button type="button" className="btn-csv w-full justify-center sm:ml-auto sm:w-auto" onClick={exportCsv}>
        <svg width="11" height="11" viewBox="0 0 12 12" fill="none" aria-hidden>
          <path
            d="M6 1v6M3.5 5L6 7.5 8.5 5M2 9.5h8"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
        Export CSV
      </button>
    </div>
  )
}

export function TopNav({ onOpenMenu }: { onOpenMenu?: () => void }) {
  const { broker, setBroker, brokerOptions, brokerColor, authEmail, logout, activeTab } = useDashboard()
  const { isLight, toggleTheme } = useTheme()
  const [menuOpen, setMenuOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setMenuOpen(false)
      }
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('click', onClick)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('click', onClick)
      document.removeEventListener('keydown', onKey)
    }
  }, [])

  return (
    <nav className="sticky top-0 z-[200] flex h-[54px] shrink-0 items-center gap-2 border-b border-[var(--border)] bg-[var(--s1)] px-4 sm:gap-3.5 sm:px-6">
      {onOpenMenu ? (
        <button
          type="button"
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border2)] text-[var(--text2)] lg:hidden"
          onClick={onOpenMenu}
          aria-label="Open navigation"
        >
          <Menu size={16} />
        </button>
      ) : null}
      <div className="min-w-0">
        <div className="truncate text-sm font-semibold text-[var(--text)]">{pageTitle(activeTab)}</div>
      </div>
      <div className="hidden h-5 w-px bg-[var(--border2)] sm:block" />
      <BrokerSelect
        value={broker}
        options={brokerOptions}
        onChange={setBroker}
        brokerColor={brokerColor}
      />
      <div className="ml-auto flex items-center gap-2.5">
        <button
          type="button"
          onClick={toggleTheme}
          title="Toggle light/dark mode"
          className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[var(--border2)] bg-[var(--s2)] text-[var(--text2)] transition-all duration-150 hover:border-[var(--border3)] hover:bg-[var(--s3)] hover:text-[var(--text)]"
        >
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{
              transform: isLight ? 'rotate(180deg)' : 'rotate(0deg)',
              transition: 'transform 0.3s',
            }}
          >
            {isLight ? (
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
            ) : (
              <>
                <circle cx="12" cy="12" r="5" />
                <line x1="12" y1="1" x2="12" y2="3" />
                <line x1="12" y1="21" x2="12" y2="23" />
                <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
                <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
                <line x1="1" y1="12" x2="3" y2="12" />
                <line x1="21" y1="12" x2="23" y2="12" />
                <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
                <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
              </>
            )}
          </svg>
        </button>
        <div className="relative" ref={wrapRef}>
          <button
            type="button"
            className="flex cursor-pointer items-center border-none bg-transparent p-0"
            onClick={() => setMenuOpen((v) => !v)}
            title="Account"
          >
            <div className="flex h-[30px] w-[30px] items-center justify-center rounded-full bg-[var(--purple)] text-[11px] font-semibold tracking-wide text-white">
              AH
            </div>
          </button>
          {menuOpen && (
            <div className="absolute right-0 top-[calc(100%+8px)] z-[300] w-[220px] overflow-hidden rounded-[var(--rlg)] border border-[var(--border2)] bg-[var(--s1)]">
              <div className="flex items-center gap-2.5 px-3.5 pb-3 pt-3.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--purple)] text-[13px] font-semibold text-white">
                  AH
                </div>
                <div>
                  <div className="text-[13px] font-medium text-[var(--text)]">Apt HQ Admin</div>
                  <div className="mt-0.5 text-[11px] text-[var(--text3)]">
                    {authEmail || 'admin@apthq.io'}
                  </div>
                </div>
              </div>
              <div className="h-px bg-[var(--border)]" />
              <button
                type="button"
                className="flex w-full cursor-pointer items-center gap-2 border-none bg-transparent px-3.5 py-2.5 text-[13px] text-[var(--text2)] transition-colors hover:bg-[var(--s2)] hover:text-[var(--red)]"
                style={{ fontFamily: "'DM Sans', sans-serif" }}
                onClick={logout}
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <polyline points="16 17 21 12 16 7" />
                  <line x1="21" y1="12" x2="9" y2="12" />
                </svg>
                Log out
              </button>
            </div>
          )}
        </div>
      </div>
    </nav>
  )
}

export function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { activeTab, setActiveTab } = useDashboard()

  const onKeyDown = (e: ReactKeyboardEvent, index: number) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    const next = e.key === 'ArrowDown' ? index + 1 : index - 1
    const item = NAV_ITEMS[(next + NAV_ITEMS.length) % NAV_ITEMS.length]
    setActiveTab(item.id)
    onClose()
  }

  return (
    <>
      {open ? (
        <button
          type="button"
          className="fixed inset-0 z-[180] bg-black/45 lg:hidden"
          aria-label="Close navigation"
          onClick={onClose}
        />
      ) : null}
      <aside
        className={`fixed inset-y-0 left-0 z-[190] flex w-[232px] flex-col border-r border-[var(--border)] bg-[var(--s1)] transition-transform duration-200 lg:static lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-[54px] shrink-0 items-center gap-2 border-b border-[var(--border)] px-4">
          <div className="logo-dot h-[7px] w-[7px] rounded-full bg-[var(--live)]" />
          <div className="min-w-0">
            <div className="text-sm font-semibold tracking-tight text-[var(--text)]">Apt HQ</div>
            <div className="text-[10px] uppercase tracking-[0.14em] text-[var(--text3)]">Operations</div>
          </div>
        </div>
        <nav className="min-h-0 flex-1 overflow-y-auto px-2 py-3" aria-label="Dashboard sections">
          {NAV.map((group) => (
            <div key={group.label} className="mb-4">
              <div className="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--text3)]">
                {group.label}
              </div>
              <div className="flex flex-col gap-0.5" role="tablist" aria-orientation="vertical">
                {group.items.map((item) => {
                  const selected = activeTab === item.id
                  const index = NAV_ITEMS.findIndex((navItem) => navItem.id === item.id)
                  const Icon = item.icon
                  return (
                    <button
                      key={item.id}
                      type="button"
                      id={`tab-${item.id}`}
                      role="tab"
                      aria-selected={selected}
                      aria-controls={`panel-${item.id}`}
                      tabIndex={selected ? 0 : -1}
                      onClick={() => {
                        setActiveTab(item.id)
                        onClose()
                      }}
                      onKeyDown={(e) => onKeyDown(e, index)}
                      className={`flex h-8 cursor-pointer items-center gap-2 rounded-lg px-2.5 text-left text-[13px] font-medium transition-colors ${
                        selected
                          ? 'bg-[var(--pur-dim)] text-[var(--purple)]'
                          : 'text-[var(--text2)] hover:bg-[var(--s2)] hover:text-[var(--text)]'
                      }`}
                    >
                      <Icon size={15} strokeWidth={1.75} />
                      <span className="truncate">{item.label}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </nav>
      </aside>
    </>
  )
}

export function FooterBar() {
  const { brokerLabel, footerStatus, footerHint } = useDashboard()

  const liveContent = () => {
    if (footerStatus === 'error') {
      return (
        <>
          <div className="ldot h-1.5 w-1.5 rounded-full bg-[var(--red)]" />
          API unavailable — {footerHint || 'Check API connection'}
        </>
      )
    }
    if (footerStatus === 'partial') {
      return (
        <>
          <div className="ldot h-1.5 w-1.5 rounded-full bg-[var(--amber)]" />
          Partial data loaded
        </>
      )
    }
    if (footerStatus === 'degraded') {
      return (
        <>
          <div className="ldot h-1.5 w-1.5 rounded-full bg-[var(--amber)]" />
          Some brokers degraded
        </>
      )
    }
    return (
      <>
        <LiveDot size={6} />
        Live data active
      </>
    )
  }

  return (
    <footer className="flex min-h-9 shrink-0 flex-col items-start justify-center gap-1 border-t border-[var(--border)] bg-[var(--s1)] px-4 py-2 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-0">
      <span className="max-w-full truncate text-[11px] text-[var(--text3)]">{brokerLabel}</span>
      <span className="flex max-w-full items-center gap-1.5 text-[11px] text-[var(--live)]">
        {liveContent()}
      </span>
    </footer>
  )
}
