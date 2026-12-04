import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useDashboard } from '../../context/DashboardContext'
import {
  useHqBrandConfig,
  useHqBrandConfigHistory,
  useHqBrandConfigs,
  usePatchHqBrandConfig,
  useRollbackHqBrandConfig,
} from '../../hooks/useBrandConfigQueries'
import {
  formatBrandConfigJson,
  hqResultMessage,
  parseBrandConfigJson,
} from '../../lib/brandConfigApi'
import type { HqBrokerResult } from '../../types/brandConfig'
import { DynamicKeyValueEditor } from '../brandConfig/DynamicKeyValueEditor'
import { SectionError } from '../ui/SectionState'
import { Badge, Pill, SectionHeader } from '../ui/Shared'

const fieldClass =
  'h-9 w-full rounded-lg border border-[var(--border2)] bg-[var(--s2)] px-3 font-mono-dm text-sm text-[var(--text)] outline-none focus:border-[var(--purple)]'

export function BrandConfigPanel() {
  const { activeTab, broker } = useDashboard()
  const tabActive = activeTab === 'brandconfig'
  const initialSlug = broker !== 'all' ? broker : 'apt'
  const [slugInput, setSlugInput] = useState(initialSlug)
  const [activeSlug, setActiveSlug] = useState(initialSlug)
  const [draft, setDraft] = useState('{\n  \n}')
  const [baseline, setBaseline] = useState('')
  const [editorOpen, setEditorOpen] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [configTypeInput, setConfigTypeInput] = useState('')
  const [allConfigType, setAllConfigType] = useState('')
  const [loadAll, setLoadAll] = useState(true)
  const [brandFilter, setBrandFilter] = useState('')
  const [keyCount, setKeyCount] = useState('—')

  const draftRef = useRef(draft)
  const baselineRef = useRef(baseline)
  const editorOpenRef = useRef(editorOpen)
  draftRef.current = draft
  baselineRef.current = baseline
  editorOpenRef.current = editorOpen

  const oneQuery = useHqBrandConfig(activeSlug, tabActive)
  const allQuery = useHqBrandConfigs(allConfigType, tabActive && loadAll)
  const history = useHqBrandConfigHistory(activeSlug, tabActive && editorOpen)
  const patch = usePatchHqBrandConfig()
  const rollback = useRollbackHqBrandConfig()

  useEffect(() => {
    if (!oneQuery.isError) return
    setEditorOpen(false)
    setKeyCount('—')
  }, [oneQuery.isError])

  useEffect(() => {
    if (!oneQuery.isSuccess || oneQuery.isFetching || !oneQuery.data) return
    const result = oneQuery.data
    if (!result.ok || !result.body) {
      setEditorOpen(false)
      setKeyCount('—')
      return
    }
    if (editorOpenRef.current && draftRef.current !== baselineRef.current) return
    const data = result.body.data ?? {}
    const formatted = formatBrandConfigJson(data)
    setEditorOpen(true)
    setDraft(formatted)
    setBaseline(formatted)
    setSaveError(null)
    setKeyCount(String(Object.keys(data).length))
  }, [oneQuery.data, oneQuery.isSuccess, oneQuery.isFetching])

  const oneError = oneQuery.isError
    ? oneQuery.error.message
    : oneQuery.data && !oneQuery.data.ok
      ? hqResultMessage(oneQuery.data)
      : null

  const dirty = editorOpen && draft !== baseline
  const status = patch.isPending
    ? 'Saving'
    : saveError || oneError
      ? 'Failed'
      : dirty
        ? 'Unsaved'
        : editorOpen
          ? 'Loaded'
          : 'Idle'

  const openBrand = (name: string) => {
    const next = name.trim()
    if (!next || next === 'all') return
    setSlugInput(next)
    setActiveSlug(next)
    setEditorOpen(false)
    setDraft('{\n  \n}')
    setBaseline('{\n  \n}')
    setSaveError(null)
  }

  const loadTypedBrand = (event?: FormEvent) => {
    event?.preventDefault()
    openBrand(slugInput)
  }

  const restore = (revision: number) => {
    rollback.mutate(
      { broker: activeSlug, revision },
      {
        onSuccess: (saved) => {
          const formatted = formatBrandConfigJson(saved)
          setDraft(formatted)
          setBaseline(formatted)
          setEditorOpen(true)
          setKeyCount(String(Object.keys(saved).length))
          setSaveError(null)
        },
        onError: (err) => setSaveError(err.message),
      },
    )
  }

  const save = () => {
    setSaveError(null)
    try {
      const config = parseBrandConfigJson(draft)
      patch.mutate(
        { broker: activeSlug.trim(), config },
        {
          onSuccess: (saved) => {
            const formatted = formatBrandConfigJson(saved)
            setDraft(formatted)
            setBaseline(formatted)
            setEditorOpen(true)
            setKeyCount(String(Object.keys(saved).length))
          },
          onError: (err) => setSaveError(err.message),
        },
      )
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Invalid JSON')
    }
  }

  const rows = Object.entries(allQuery.data?.brokers ?? {})
  const filter = brandFilter.trim().toLowerCase()
  const visibleRows = rows.filter(([name]) => !filter || name.toLowerCase().includes(filter))

  return (
    <section className="flex h-full min-h-0 flex-1 flex-col">
      <div className="shrink-0">
        <SectionHeader
          title="Brand Config"
          titleColor="var(--purple)"
          badge={<Badge variant="strat">HQ</Badge>}
          lineColor="var(--pur-bd)"
        />
      </div>

      <div className="grid min-h-0 flex-1 grid-rows-[minmax(9rem,32%)_minmax(0,1fr)] gap-3 xl:grid-cols-[240px_minmax(0,1fr)] xl:grid-rows-1">
        <aside className="flex min-h-0 flex-col overflow-hidden rounded-[var(--rlg)] border border-[var(--border)] bg-[var(--s1)] p-3">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[var(--text)]">Brands</h2>
            <span className="font-mono-dm text-[11px] text-[var(--text3)]">
              {rows.length ? `${rows.length}` : '—'}
            </span>
          </div>

          <form onSubmit={loadTypedBrand} className="mb-3 flex gap-2">
            <input
              type="text"
              value={slugInput}
              onChange={(e) => setSlugInput(e.target.value)}
              placeholder="apt, smc, bajaj"
              aria-label="Brand slug"
              className={fieldClass}
            />
            <button
              type="submit"
              className="btn-csv h-9 shrink-0 px-3"
              disabled={!slugInput.trim() || slugInput.trim() === 'all' || oneQuery.isFetching}
            >
              Open
            </button>
          </form>

          <input
            type="search"
            value={brandFilter}
            onChange={(e) => setBrandFilter(e.target.value)}
            placeholder="Find a brand"
            aria-label="Find a brand"
            className={`${fieldClass} mb-3`}
          />

          {allQuery.isError ? (
            <SectionError message={allQuery.error.message} onRetry={() => void allQuery.refetch()} />
          ) : (
            <div className="min-h-0 flex-1 space-y-1 overflow-auto pr-1">
              {loadAll && allQuery.isFetching && !allQuery.data ? (
                <p className="px-2 py-3 text-xs text-[var(--text3)]">Loading brands...</p>
              ) : visibleRows.length === 0 ? (
                <p className="px-2 py-3 text-xs text-[var(--text3)]">
                  {rows.length === 0 ? 'No brands loaded yet.' : 'No brands match that search.'}
                </p>
              ) : (
                visibleRows.map(([name, result]) => (
                  <BrandListItem
                    key={name}
                    name={name}
                    result={result}
                    selected={name === activeSlug}
                    onOpen={openBrand}
                  />
                ))
              )}
            </div>
          )}

          <details className="mt-2 shrink-0">
            <summary className="cursor-pointer text-[11px] text-[var(--text3)]">Read filter</summary>
            <div className="mt-2 flex gap-2">
              <input
                type="text"
                value={configTypeInput}
                onChange={(e) => setConfigTypeInput(e.target.value)}
                placeholder="config_type"
                aria-label="Config type filter"
                className={fieldClass}
              />
              <button
                type="button"
                className="act-btn h-9 shrink-0"
                disabled={allQuery.isFetching}
                onClick={() => {
                  setAllConfigType(configTypeInput.trim())
                  if (!loadAll) setLoadAll(true)
                }}
              >
                Apply
              </button>
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-[var(--text3)]">
              A filtered list is for browsing. Open a brand, then edit its full document.
            </p>
          </details>
        </aside>

        <div className="flex min-h-0 flex-col overflow-hidden rounded-[var(--rlg)] border border-[var(--border)] bg-[var(--s1)] p-3">
          <div className="mb-2 flex shrink-0 flex-col gap-2 border-b border-[var(--border2)] pb-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate font-mono-dm text-base font-semibold text-[var(--text)]">
                  {activeSlug || 'No brand'}
                </h2>
                <Pill variant={status === 'Failed' ? 'red' : status === 'Unsaved' ? 'amber' : status === 'Loaded' ? 'green' : 'gray'}>
                  {status}
                </Pill>
              </div>
              <p className="mt-1 text-xs text-[var(--text3)]">
                {keyCount === '—' ? 'Open a brand to edit its theme.' : `${keyCount} top-level keys. Saving replaces the whole document.`}
              </p>
            </div>
            <button
              type="button"
              className="btn-csv h-9 justify-center px-4"
              disabled={!editorOpen || patch.isPending || !activeSlug.trim() || activeSlug.trim() === 'all'}
              onClick={save}
            >
              {patch.isPending ? 'Saving...' : dirty ? 'Save changes' : 'Save document'}
            </button>
          </div>

          {saveError ? (
            <p className="mb-3 text-sm text-[var(--red)]" role="alert">
              {saveError}
            </p>
          ) : null}

          {!editorOpen && oneQuery.isFetching && !oneError ? (
            <div className="rounded-xl border border-[var(--border2)] bg-[var(--s2)] px-4 py-8 text-sm text-[var(--text3)]">
              Loading {activeSlug}...
            </div>
          ) : !editorOpen && oneError ? (
            <SectionError message={oneError} onRetry={() => void oneQuery.refetch()} />
          ) : editorOpen ? (
            <div className="flex min-h-0 flex-1 flex-col">
              <details className="mb-2 shrink-0 rounded border border-[var(--border2)] px-2 py-1">
                <summary className="cursor-pointer text-[11px] text-[var(--text3)]">
                  History{history.data ? ` ${history.data.revisions.length}` : ''}
                </summary>
                {history.isError ? (
                  <p className="py-1 text-[11px] text-[var(--red)]">{history.error.message}</p>
                ) : history.isFetching && !history.data ? (
                  <p className="py-1 text-[11px] text-[var(--text3)]">Loading revisions...</p>
                ) : (
                  <ul className="max-h-28 overflow-auto py-1">
                    {(history.data?.revisions ?? []).map((item) => (
                      <li key={item.revision} className="flex items-center gap-2 py-0.5 text-[11px]">
                        <span className="font-mono-dm text-[var(--text2)]">v{item.revision}</span>
                        <span className="text-[var(--text3)]">{item.action}</span>
                        <span className="min-w-0 flex-1 truncate text-[var(--text3)]">
                          {item.note || item.createdAt}
                        </span>
                        <button
                          type="button"
                          className="act-btn h-6 px-1.5"
                          disabled={rollback.isPending}
                          onClick={() => restore(item.revision)}
                        >
                          Restore
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </details>
              <div className="min-h-0 flex-1">
                <DynamicKeyValueEditor
                  jsonString={draft}
                  onChange={(value) => {
                    setDraft(value)
                    setSaveError(null)
                  }}
                  label="Document"
                  ariaLabel="Brand config editor"
                  mediaBroker={activeSlug}
                />
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-[var(--border2)] px-4 py-10 text-center text-sm text-[var(--text3)]">
              {activeSlug.trim() === 'all'
                ? 'all is read-only. Choose a single brand.'
                : 'Choose a brand from the list, or type a slug and press Open.'}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

function BrandListItem({
  name,
  result,
  selected,
  onOpen,
}: {
  name: string
  result: HqBrokerResult
  selected: boolean
  onOpen: (broker: string) => void
}) {
  const data = result.ok ? result.body?.data : undefined
  const keys = data ? Object.keys(data) : []
  return (
    <button
      type="button"
      disabled={!result.ok || name === 'all'}
      onClick={() => onOpen(name)}
      className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition-colors disabled:cursor-default ${
        selected
          ? 'bg-[var(--pur-dim)] text-[var(--text)]'
          : 'text-[var(--text2)] hover:bg-[var(--s2)]'
      }`}
    >
      <span className="min-w-0">
        <span className="block truncate font-mono-dm text-xs font-medium">{name}</span>
        <span className="mt-0.5 block truncate text-[10px] text-[var(--text3)]">
          {result.ok ? (keys.length ? `${keys.length} keys` : 'empty') : hqResultMessage(result)}
        </span>
      </span>
      <span className={result.ok ? 'hc-chip ok' : 'hc-chip err'}>{result.ok ? 'ok' : 'err'}</span>
    </button>
  )
}
