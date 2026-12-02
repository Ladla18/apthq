import { useEffect, useRef, useState } from 'react'
import { mediaUploadBroker, uploadMediaFile } from '../../lib/brandMediaApi'
import {
  flattenObject,
  isHexColor,
  unflattenEntries,
  type KeyValueEntry,
} from '../../lib/jsonFlatten'
import { formatBrandConfigJson } from '../../lib/brandConfigApi'

interface DynamicKeyValueEditorProps {
  jsonString: string
  onChange: (newJsonString: string) => void
  label?: string
  ariaLabel?: string
  mediaBroker?: string
}

function canUploadAsset(group: string, key: string): boolean {
  if (group === 'assets') return true
  return /(^|\.)(assets|logo|favicon|icon|image)(\.|$)/i.test(key)
}

function sameEntries(current: KeyValueEntry[], next: KeyValueEntry[]) {
  if (current.length !== next.length) return false
  return current.every(
    (entry, index) =>
      entry.key === next[index]?.key &&
      entry.value === next[index]?.value &&
      entry.type === next[index]?.type,
  )
}

function withStableIds(current: KeyValueEntry[], next: KeyValueEntry[]) {
  const used = new Set<string>()
  return next.map((entry) => {
    const match = current.find((item) => item.key === entry.key && !used.has(item.id))
    if (!match) return entry
    used.add(match.id)
    return { ...entry, id: match.id }
  })
}

function sectionKey(raw: string): string | null {
  const name = raw.trim().toLowerCase().replace(/\s+/g, '')
  if (name === 'general' || !/^[a-z][a-z0-9_-]*$/.test(name)) return null
  return name
}

function fieldGroups(entries: { entry: KeyValueEntry; index: number }[]) {
  const groups = new Map<string, { entry: KeyValueEntry; index: number; label: string }[]>()
  for (const item of entries) {
    const dot = item.entry.key.indexOf('.')
    const group = dot === -1 ? 'General' : item.entry.key.slice(0, dot)
    const label = dot === -1 ? item.entry.key : item.entry.key.slice(dot + 1)
    const list = groups.get(group) ?? []
    list.push({ ...item, label })
    groups.set(group, list)
  }
  return [...groups.entries()]
}

export function DynamicKeyValueEditor({
  jsonString,
  onChange,
  label = 'Config Fields',
  ariaLabel = 'Dynamic Form Editor',
  mediaBroker,
}: DynamicKeyValueEditorProps) {
  const [mode, setMode] = useState<'form' | 'json'>('form')
  const [entries, setEntries] = useState<KeyValueEntry[]>([])
  const [parseError, setParseError] = useState<string | null>(null)
  const [filter, setFilter] = useState('')
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({})
  const [uploadingKey, setUploadingKey] = useState<string | null>(null)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [sectionName, setSectionName] = useState('')
  const [sectionError, setSectionError] = useState<string | null>(null)
  const uploadRef = useRef<HTMLInputElement>(null)
  const uploadIndex = useRef<number | null>(null)
  const entriesRef = useRef(entries)
  entriesRef.current = entries

  useEffect(() => {
    try {
      const parsed = JSON.parse(jsonString || '{}') as unknown
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const flat = flattenObject(parsed as Record<string, unknown>)
        setEntries((current) => (sameEntries(current, flat) ? current : withStableIds(current, flat)))
        setParseError(null)
      } else {
        setEntries([])
      }
    } catch {
      setParseError('Invalid JSON structure')
    }
  }, [jsonString])

  const syncEntriesToJson = (updated: KeyValueEntry[]) => {
    setEntries(updated)
    const newObj = unflattenEntries(updated)
    const formatted = formatBrandConfigJson(newObj)
    onChange(formatted)
  }

  const handleKeyChange = (index: number, newKey: string) => {
    const updated = [...entries]
    updated[index] = { ...updated[index], key: newKey }
    syncEntriesToJson(updated)
  }

  const handleValueChange = (index: number, newValue: string) => {
    const updated = [...entries]
    const current = updated[index]
    let detectedType = current.type

    // Auto-detect color or boolean if type is still string
    if (detectedType === 'string' || detectedType === 'color') {
      if (isHexColor(newValue)) {
        detectedType = 'color'
      } else if (detectedType === 'color' && !isHexColor(newValue)) {
        detectedType = 'string'
      }
    }

    updated[index] = {
      ...current,
      value: newValue,
      type: detectedType,
    }
    syncEntriesToJson(updated)
  }

  const handleTypeChange = (index: number, newType: KeyValueEntry['type']) => {
    const updated = [...entries]
    let val = updated[index].value
    if (newType === 'color' && !val.startsWith('#')) {
      val = '#8b5cf6'
    } else if (newType === 'boolean') {
      val = val.toLowerCase() === 'true' ? 'true' : 'false'
    }
    updated[index] = { ...updated[index], type: newType, value: val }
    syncEntriesToJson(updated)
  }

  const addToGroup = (group: string) => {
    setCollapsed((current) => ({ ...current, [group]: false }))
    setFilter('')
    const taken = new Set(entries.map((entry) => entry.key))
    let count = 1
    let key = group === 'General' ? 'new' : `${group}.new`
    while (taken.has(key)) {
      count += 1
      key = group === 'General' ? `new${count}` : `${group}.new${count}`
    }
    if (group === 'colors') {
      handleAddEntry(key, '#8b5cf6', 'color')
      return
    }
    handleAddEntry(key, '')
  }

  const createSection = (raw: string) => {
    const name = sectionKey(raw)
    if (!name) {
      setSectionError('Use a name like seo or links')
      return
    }
    setSectionError(null)
    setSectionName('')
    addToGroup(name)
  }

  const handleAddEntry = (initialKey = '', initialValue = '', type: KeyValueEntry['type'] = 'string') => {
    const newEntry: KeyValueEntry = {
      id: `entry_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      key: initialKey,
      value: initialValue,
      type: isHexColor(initialValue) ? 'color' : type,
    }
    const updated = [...entries, newEntry]
    syncEntriesToJson(updated)
  }

  const handleDeleteEntry = (index: number) => {
    const updated = entries.filter((_, i) => i !== index)
    syncEntriesToJson(updated)
  }

  const uploadAsset = async (file: File) => {
    const index = uploadIndex.current
    const broker = mediaBroker?.trim()
    if (index == null || !broker) return
    const current = entriesRef.current[index]
    if (!current) return
    setUploadingKey(current.key)
    setUploadError(null)
    try {
      const result = await uploadMediaFile(file, 'assets', broker)
      const storedAs = mediaUploadBroker(broker)
      const own = result.brokers?.[storedAs] ?? result.brokers?.[broker]
      if (!own?.ok || !own.url) {
        throw new Error(own?.error || `${storedAs} did not accept ${file.name}`)
      }
      const latest = entriesRef.current
      const row = latest[index]
      if (!row) return
      const updated = [...latest]
      updated[index] = { ...row, value: own.url, type: 'string' }
      syncEntriesToJson(updated)
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Upload failed')
    } finally {
      setUploadingKey(null)
    }
  }

  const query = filter.trim().toLowerCase()
  const visible = entries
    .map((entry, index) => ({ entry, index }))
    .filter(
      ({ entry }) =>
        !query ||
        entry.key.toLowerCase().includes(query) ||
        entry.value.toLowerCase().includes(query),
    )
  const groups = fieldGroups(visible)
  const fieldClass =
    'h-7 w-full rounded border border-transparent bg-transparent px-1.5 font-mono-dm text-[11px] text-[var(--text)] outline-none hover:border-[var(--border2)] focus:border-[var(--purple)] focus:bg-[var(--s2)]'

  return (
    <div aria-label={ariaLabel} className="flex h-full min-h-0 flex-col">
      <div className="mb-2 flex shrink-0 flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-[var(--text)]">{label}</span>
        <span className="font-mono-dm text-[10px] text-[var(--text3)]">{entries.length}</span>
        <input
          type="search"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Filter key or value"
          aria-label="Filter fields"
          className="h-7 min-w-[140px] flex-1 rounded border border-[var(--border2)] bg-[var(--s2)] px-2 font-mono-dm text-[11px] text-[var(--text)] outline-none focus:border-[var(--purple)]"
        />
        {mode === 'form' && groups.length > 0 ? (
          <button
            type="button"
            className="text-[11px] text-[var(--text3)] hover:text-[var(--text)]"
            onClick={() => {
              const anyOpen = groups.some(([group]) => !collapsed[group])
              setCollapsed(anyOpen ? Object.fromEntries(groups.map(([group]) => [group, true])) : {})
            }}
          >
            {groups.some(([group]) => !collapsed[group]) ? 'Collapse' : 'Expand'}
          </button>
        ) : null}
        {mode === 'form' ? (
          <form
            className="flex items-center gap-1"
            onSubmit={(event) => {
              event.preventDefault()
              createSection(sectionName)
            }}
          >
            <input
              type="text"
              value={sectionName}
              onChange={(event) => {
                setSectionName(event.target.value)
                setSectionError(null)
              }}
              placeholder="seo"
              aria-label="New section name"
              className="h-7 w-24 rounded border border-[var(--border2)] bg-[var(--s2)] px-2 font-mono-dm text-[11px] text-[var(--text)] outline-none focus:border-[var(--purple)]"
            />
            <button type="submit" className="act-btn h-7 px-2 text-[11px]">
              New section
            </button>
          </form>
        ) : null}
        <button type="button" className="act-btn h-7 px-2 text-[11px]" onClick={() => handleAddEntry('', '')}>
          Add
        </button>
        <div className="flex items-center rounded border border-[var(--border2)] bg-[var(--s2)] p-0.5">
          <button
            type="button"
            onClick={() => setMode('form')}
            className={`rounded px-2 py-0.5 text-[11px] font-medium ${
              mode === 'form' ? 'bg-[var(--purple)] text-white' : 'text-[var(--text3)]'
            }`}
          >
            Fields
          </button>
          <button
            type="button"
            onClick={() => setMode('json')}
            className={`rounded px-2 py-0.5 text-[11px] font-medium ${
              mode === 'json' ? 'bg-[var(--purple)] text-white' : 'text-[var(--text3)]'
            }`}
          >
            JSON
          </button>
        </div>
      </div>

      {mode === 'form' ? (
        <div className="flex min-h-0 flex-1 flex-col">
          {parseError ? (
            <div className="mb-2 rounded border border-red-500/30 bg-red-500/10 px-2 py-1 text-[11px] text-[var(--red)]">
              {parseError}. Switch to JSON to fix the document.
            </div>
          ) : null}
          {uploadError ? (
            <div className="mb-2 rounded border border-red-500/30 bg-red-500/10 px-2 py-1 text-[11px] text-[var(--red)]">
              {uploadError}
            </div>
          ) : null}
          {sectionError ? (
            <div className="mb-2 rounded border border-red-500/30 bg-red-500/10 px-2 py-1 text-[11px] text-[var(--red)]">
              {sectionError}
            </div>
          ) : null}
          <input
            ref={uploadRef}
            type="file"
            accept="image/*,.svg,.ico"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (file) void uploadAsset(file)
            }}
          />

          {entries.length === 0 ? (
            <p className="py-6 text-center text-xs text-[var(--text3)]">No fields. Type a section name and use New section.</p>
          ) : groups.length === 0 ? (
            <p className="py-6 text-center text-xs text-[var(--text3)]">No fields match that filter.</p>
          ) : (
            <div className="min-h-0 flex-1 overflow-auto rounded-lg border border-[var(--border2)] bg-[var(--s1)]">
              {groups.map(([group, items]) => {
                const isCollapsed = collapsed[group] ?? false
                return (
                  <section key={group} className="border-b border-[var(--border2)] last:border-b-0">
                    <div className="sticky top-0 z-[1] flex items-center gap-2 bg-[var(--s2)] px-2 py-1">
                      <button
                        type="button"
                        className="flex min-w-0 flex-1 items-center gap-2 text-left"
                        onClick={() => setCollapsed((current) => ({ ...current, [group]: !isCollapsed }))}
                      >
                        <span className="w-3 text-[10px] text-[var(--text3)]">{isCollapsed ? '▸' : '▾'}</span>
                        <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text2)]">
                          {group}
                        </span>
                        <span className="font-mono-dm text-[10px] text-[var(--text3)]">{items.length}</span>
                      </button>
                      <button
                        type="button"
                        className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-sm leading-none text-[var(--text2)] hover:bg-[var(--s1)] hover:text-[var(--text)]"
                        aria-label={`Add field to ${group}`}
                        title={`Add field to ${group}`}
                        onClick={() => addToGroup(group)}
                      >
                        +
                      </button>
                    </div>
                    {isCollapsed
                      ? null
                      : items.map(({ entry, index, label: fieldLabel }) => (
                          <div
                            key={entry.id}
                            className="grid grid-cols-[minmax(0,0.9fr)_4.5rem_minmax(0,1.2fr)_1.25rem] items-center gap-1 border-t border-[var(--border2)] px-2 py-0.5"
                          >
                            <input
                              type="text"
                              value={fieldLabel}
                              title={entry.key}
                              aria-label={`Field ${entry.key}`}
                              onChange={(e) => {
                                const nextKey =
                                  group === 'General' ? e.target.value : `${group}.${e.target.value}`
                                handleKeyChange(index, nextKey)
                              }}
                              placeholder="name"
                              className={fieldClass}
                            />
                            <select
                              value={entry.type}
                              aria-label={`Type for ${entry.key}`}
                              onChange={(e) =>
                                handleTypeChange(index, e.target.value as KeyValueEntry['type'])
                              }
                              className={`${fieldClass} text-[var(--text3)]`}
                            >
                              <option value="string">text</option>
                              <option value="color">color</option>
                              <option value="number">num</option>
                              <option value="boolean">bool</option>
                              <option value="json">json</option>
                            </select>
                            <div className="flex min-w-0 items-center gap-1">
                              {mediaBroker && canUploadAsset(group, entry.key) ? (
                                <button
                                  type="button"
                                  className="h-7 shrink-0 rounded border border-[var(--border2)] px-1.5 text-[10px] text-[var(--text2)] hover:text-[var(--text)]"
                                  disabled={uploadingKey === entry.key}
                                  onClick={() => {
                                    uploadIndex.current = index
                                    uploadRef.current?.click()
                                  }}
                                >
                                  {uploadingKey === entry.key ? '...' : 'Upload'}
                                </button>
                              ) : null}
                              {entry.type === 'color' ? (
                                <input
                                  type="color"
                                  value={isHexColor(entry.value) ? entry.value : '#8b5cf6'}
                                  onChange={(e) => handleValueChange(index, e.target.value)}
                                  className="h-5 w-5 shrink-0 cursor-pointer rounded border border-[var(--border2)] bg-transparent p-0"
                                  aria-label={`Color for ${entry.key}`}
                                />
                              ) : null}
                              {entry.type === 'boolean' ? (
                                <button
                                  type="button"
                                  aria-label={`Value for ${entry.key}`}
                                  onClick={() =>
                                    handleValueChange(
                                      index,
                                      entry.value.toLowerCase() === 'true' ? 'false' : 'true',
                                    )
                                  }
                                  className={`h-7 rounded px-2 font-mono-dm text-[11px] ${
                                    entry.value.toLowerCase() === 'true'
                                      ? 'bg-[var(--live-dim)] text-[var(--live)]'
                                      : 'bg-[var(--s2)] text-[var(--text3)]'
                                  }`}
                                >
                                  {entry.value.toLowerCase() === 'true' ? 'true' : 'false'}
                                </button>
                              ) : (
                                <input
                                  type={entry.type === 'number' ? 'number' : 'text'}
                                  value={entry.value}
                                  aria-label={`Value for ${entry.key}`}
                                  onChange={(e) => handleValueChange(index, e.target.value)}
                                  placeholder="value"
                                  className={fieldClass}
                                />
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDeleteEntry(index)}
                              title={`Remove ${entry.key}`}
                              aria-label={`Remove ${entry.key}`}
                              className="text-sm leading-none text-[var(--text3)] hover:text-[var(--red)]"
                            >
                              ×
                            </button>
                          </div>
                        ))}
                  </section>
                )
              })}
            </div>
          )}
        </div>
      ) : (
        <textarea
          value={jsonString}
          onChange={(e) => onChange(e.target.value)}
          rows={16}
          spellCheck={false}
          className="min-h-0 w-full flex-1 resize-none rounded-lg border border-[var(--border2)] bg-[var(--s2)] p-2 font-mono-dm text-[11px] leading-snug text-[var(--text)] outline-none focus:border-[var(--purple)]"
          aria-label="Raw config JSON editor"
        />
      )}
    </div>
  )
}
