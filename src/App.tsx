import { lazy, Suspense, useState } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { DashboardProvider, useDashboard } from './context/DashboardContext'
import { LoginScreen } from './components/auth/LoginScreen'
import { ErrorBoundary } from './components/ErrorBoundary'
import { FooterBar, Sidebar, TopNav } from './components/layout/Layout'
import { PanelFallback } from './components/ui/Skeleton'

const AnalyticsPanel = lazy(() =>
  import('./components/panels/AnalyticsPanel').then((m) => ({
    default: m.AnalyticsPanel,
  })),
)
const TechPanel = lazy(() =>
  import('./components/panels/TechPanel').then((m) => ({ default: m.TechPanel })),
)
const HealthCheckPanel = lazy(() =>
  import('./components/panels/HealthCheckPanel').then((m) => ({
    default: m.HealthCheckPanel,
  })),
)
const BrandConfigPanel = lazy(() =>
  import('./components/panels/BrandConfigPanel').then((m) => ({
    default: m.BrandConfigPanel,
  })),
)
const BrandMediaPanel = lazy(() =>
  import('./components/panels/BrandMediaPanel').then((m) => ({
    default: m.BrandMediaPanel,
  })),
)
const HealthCheckV3Panel = lazy(() =>
  import('./components/panels/HealthCheckV3Panel').then((m) => ({
    default: m.HealthCheckV3Panel,
  })),
)
const DebugStrategyPanel = lazy(() =>
  import('./components/panels/DebugStrategyPanel').then((m) => ({
    default: m.DebugStrategyPanel,
  })),
)
const HqOpsPanel = lazy(() =>
  import('./components/panels/HqOpsPanel').then((m) => ({
    default: m.HqOpsPanel,
  })),
)
const InternalUserRedirectPanel = lazy(() =>
  import('./components/panels/InternalUserRedirectPanel').then((m) => ({
    default: m.InternalUserRedirectPanel,
  })),
)
const DeepAnalyticsPanel = lazy(() =>
  import('./components/panels/DeepAnalyticsPanel').then((m) => ({
    default: m.DeepAnalyticsPanel,
  })),
)
const ChatTicketsPanel = lazy(() =>
  import('./components/panels/ChatTicketsPanel').then((m) => ({
    default: m.ChatTicketsPanel,
  })),
)

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      gcTime: 300_000,
      refetchOnWindowFocus: false,
      refetchOnMount: false,
      refetchOnReconnect: false,
      retry: 1,
    },
  },
})

function TabPanel({ fill = false }: { fill?: boolean }) {
  const { activeTab } = useDashboard()

  const panel = {
    analytics: (
      <ErrorBoundary label="Analytics">
        <AnalyticsPanel />
      </ErrorBoundary>
    ),
    tech: (
      <ErrorBoundary label="Tech & System">
        <TechPanel />
      </ErrorBoundary>
    ),
    healthcheck: (
      <ErrorBoundary label="Health Check">
        <HealthCheckPanel />
      </ErrorBoundary>
    ),
    brandconfig: (
      <ErrorBoundary label="Brand Config">
        <BrandConfigPanel />
      </ErrorBoundary>
    ),
    brandmedia: (
      <ErrorBoundary label="Brand Media">
        <BrandMediaPanel />
      </ErrorBoundary>
    ),
    healthcheckv3: (
      <ErrorBoundary label="Health Check v3">
        <HealthCheckV3Panel />
      </ErrorBoundary>
    ),
    debugstrategy: (
      <ErrorBoundary label="Debug Strategy">
        <DebugStrategyPanel />
      </ErrorBoundary>
    ),
    hqops: (
      <ErrorBoundary label="HQ Ops">
        <HqOpsPanel />
      </ErrorBoundary>
    ),
    internalredirect: (
      <ErrorBoundary label="Internal User Redirect">
        <InternalUserRedirectPanel />
      </ErrorBoundary>
    ),
    deepanalytics: (
      <ErrorBoundary label="Deep Analytics">
        <DeepAnalyticsPanel />
      </ErrorBoundary>
    ),
    chattickets: (
      <ErrorBoundary label="Chat Tickets">
        <ChatTicketsPanel />
      </ErrorBoundary>
    ),
  }[activeTab]

  return (
    <Suspense fallback={<PanelFallback />}>
      <div
        role="tabpanel"
        id={`panel-${activeTab}`}
        aria-labelledby={`tab-${activeTab}`}
        className={fill ? 'flex min-h-0 flex-1 flex-col' : undefined}
      >
        {panel}
      </div>
    </Suspense>
  )
}

function DashboardShell() {
  const { isAuthenticated, activeTab } = useDashboard()
  const [navOpen, setNavOpen] = useState(false)
  const fitScreen =
    activeTab === 'brandconfig' || activeTab === 'brandmedia' || activeTab === 'chattickets'

  if (!isAuthenticated) {
    return <LoginScreen />
  }

  return (
    <div className="flex h-dvh overflow-hidden bg-[var(--bg)]">
      <Sidebar open={navOpen} onClose={() => setNavOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopNav onOpenMenu={() => setNavOpen(true)} />
        <main
          className={
            fitScreen
              ? 'flex min-h-0 flex-1 flex-col overflow-hidden px-4 py-3 sm:px-6'
              : 'min-h-0 flex-1 overflow-auto px-4 py-5 sm:px-6'
          }
        >
          <TabPanel fill={fitScreen} />
        </main>
        <FooterBar />
      </div>
    </div>
  )
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <DashboardProvider>
        <DashboardShell />
      </DashboardProvider>
    </QueryClientProvider>
  )
}

export default App
