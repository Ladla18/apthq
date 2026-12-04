import { useEffect, useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { withAuth } from '../../lib/authToken'
import {
  browseMedia,
  createMediaFolder,
  deleteMediaFile,
  deleteMediaFolder,
  findMediaFile,
  listMediaBrokers,
  mediaPreviewUrl,
  moveMedia,
  replicateMedia,
  summarizeMediaResult,
  uploadMediaFile,
} from '../../lib/brandMediaApi'
import { brandMediaKeys } from '../../lib/queryKeys'
import type { MediaActionResult, MediaFile, MediaFolder } from '../../types/brandMedia'
import { Badge, SectionHeader } from '../ui/Shared'

const controlClass =
  'h-7 rounded border border-[var(--border2)] bg-[var(--s2)] px-2 font-mono-dm text-[11px] text-[var(--text)] outline-none focus:border-[var(--purple)]'

function MediaPreview({ broker, path, alt }: { broker: string; path: string; alt: string }) {
  const [src, setSrc] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    let objectUrl = ''
    let active = true
    setSrc(null)
    void fetch(mediaPreviewUrl(broker, path), withAuth({ signal: controller.signal }))
      .then((res) => (res.ok ? res.blob() : null))
      .then((blob) => {
        if (!active || !blob) return
        objectUrl = URL.createObjectURL(blob)
        setSrc(objectUrl)
      })
      .catch(() => {
        if (active) setSrc(null)
      })
    return () => {
      active = false
      controller.abort()
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [broker, path])

  if (!src) return null
  return (
    <img
      src={src}
      alt={alt}
      className="max-h-40 w-full rounded border border-[var(--border2)] bg-[var(--s2)] object-contain"
    />
  )
}

function formatSize(size: number): string {
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(size < 10_240 ? 1 : 0)} KB`
  return `${(size / 1024 / 1024).toFixed(1)} MB`
}

function parentPath(path: string): string {
  const parts = path.split('/').filter(Boolean)
  parts.pop()
  return parts.join('/')
}

export function BrandMediaPanel() {
  const queryClient = useQueryClient()
  const fileRef = useRef<HTMLInputElement>(null)
  const [broker, setBroker] = useState('')
  const [path, setPath] = useState('')
  const [pageToken, setPageToken] = useState('')
  const [targets, setTargets] = useState<string[]>([])
  const [useAll, setUseAll] = useState(false)
  const [selected, setSelected] = useState<MediaFile | null>(null)
  const [folderName, setFolderName] = useState('')
  const [moveTo, setMoveTo] = useState('')
  const [notice, setNotice] = useState('Images only, up to 4 MB. Paths are relative to brand-media.')
  const [presence, setPresence] = useState<MediaActionResult | null>(null)

  const brokersQuery = useQuery({
    queryKey: brandMediaKeys.brokers(),
    queryFn: ({ signal }) => listMediaBrokers(signal),
  })
  const brokers = brokersQuery.data ?? []

  useEffect(() => {
    if (!broker && brokers[0]) setBroker(brokers[0].slug)
  }, [broker, brokers])

  useEffect(() => {
    setTargets((current) => (current.length || !broker ? current : [broker]))
  }, [broker])

  const listQuery = useQuery({
    queryKey: brandMediaKeys.list(broker, path, pageToken),
    queryFn: ({ signal }) => browseMedia(broker, path, { nextToken: pageToken || undefined }, signal),
    enabled: broker.length > 0,
  })

  const writeBroker = useAll ? 'all' : targets.length ? targets.join(',') : broker

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: brandMediaKeys.all })
  }

  const run = async (action: () => Promise<MediaActionResult>, done: string) => {
    try {
      const result = await action()
      setNotice(`${done}. ${summarizeMediaResult(result)}`)
      setPresence(result)
      await refresh()
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Request failed')
    }
  }

  const upload = useMutation({
    mutationFn: (file: File) => uploadMediaFile(file, path, writeBroker),
    onSuccess: async (result, file) => {
      setNotice(`Uploaded ${file.name}. ${summarizeMediaResult(result)}`)
      setPresence(result)
      await refresh()
    },
    onError: (err) => setNotice(err instanceof Error ? err.message : 'Upload failed'),
  })

  const crumbs = useMemo(() => {
    const parts = path.split('/').filter(Boolean)
    return parts.map((part, index) => ({
      label: part,
      path: parts.slice(0, index + 1).join('/'),
    }))
  }, [path])

  const openFolder = (next: string) => {
    setPath(next)
    setPageToken('')
    setSelected(null)
    setPresence(null)
  }

  const toggleTarget = (slug: string) => {
    setUseAll(false)
    setTargets((current) =>
      current.includes(slug) ? current.filter((item) => item !== slug) : [...current, slug],
    )
  }

  const folders = listQuery.data?.folders ?? []
  const files = listQuery.data?.files ?? []
  const busy = upload.isPending

  return (
    <section className="flex h-full min-h-0 flex-1 flex-col">
      <div className="shrink-0">
        <SectionHeader
          title="Brand Media"
          titleColor="var(--purple)"
          badge={<Badge variant="strat">S3</Badge>}
          lineColor="var(--pur-bd)"
        />
      </div>

      <div className="mb-2 flex shrink-0 flex-wrap items-center gap-2">
        <select
          aria-label="Browse broker"
          className={controlClass}
          value={broker}
          onChange={(e) => {
            setBroker(e.target.value)
            openFolder('')
          }}
        >
          {brokers.length === 0 ? <option value="">No brokers</option> : null}
          {brokers.map((item) => (
            <option key={item.slug} value={item.slug}>
              {item.slug}
            </option>
          ))}
        </select>
        <div className="flex min-w-0 flex-1 items-center gap-1 overflow-hidden font-mono-dm text-[11px] text-[var(--text2)]">
          <button type="button" className="shrink-0 hover:text-[var(--text)]" onClick={() => openFolder('')}>
            brand-media
          </button>
          {crumbs.map((crumb) => (
            <span key={crumb.path} className="flex min-w-0 items-center gap-1">
              <span className="text-[var(--text3)]">/</span>
              <button
                type="button"
                className="truncate hover:text-[var(--text)]"
                onClick={() => openFolder(crumb.path)}
              >
                {crumb.label}
              </button>
            </span>
          ))}
        </div>
        <input ref={fileRef} type="file" accept="image/*,.svg,.ico" className="hidden" onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (!file || !broker) return
          upload.mutate(file)
        }} />
        <button
          type="button"
          className="btn-csv h-7 px-2 text-[11px]"
          disabled={!broker || busy}
          onClick={() => fileRef.current?.click()}
        >
          {busy ? 'Uploading...' : 'Upload'}
        </button>
        <form
          className="flex items-center gap-1"
          onSubmit={(e) => {
            e.preventDefault()
            const name = folderName.trim().replace(/^\/+|\/+$/g, '')
            if (!name || !broker) return
            const next = path ? `${path}/${name}` : name
            void run(() => createMediaFolder(next, writeBroker), `Folder ${next}`)
            setFolderName('')
          }}
        >
          <input
            value={folderName}
            onChange={(e) => setFolderName(e.target.value)}
            placeholder="new folder"
            aria-label="New folder name"
            className={`${controlClass} w-28`}
          />
          <button type="submit" className="act-btn h-7 px-2 text-[11px]" disabled={!broker || !folderName.trim()}>
            Folder
          </button>
        </form>
      </div>

      <div className="mb-2 flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1">
        <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text3)]">Write to</span>
        <label className="flex items-center gap-1 text-[11px] text-[var(--text2)]">
          <input
            type="checkbox"
            checked={useAll}
            onChange={(e) => setUseAll(e.target.checked)}
          />
          all
        </label>
        {brokers.map((item) => (
          <label key={item.slug} className="flex items-center gap-1 font-mono-dm text-[11px] text-[var(--text2)]">
            <input
              type="checkbox"
              checked={!useAll && targets.includes(item.slug)}
              onChange={() => toggleTarget(item.slug)}
            />
            {item.slug}
          </label>
        ))}
        <span className="ml-auto truncate text-[11px] text-[var(--text3)]">{notice}</span>
      </div>

      <div className="grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)_minmax(8rem,34%)] gap-3 xl:grid-cols-[minmax(0,1fr)_320px] xl:grid-rows-1">
        <div className="min-h-0 overflow-auto rounded-lg border border-[var(--border)] bg-[var(--s1)]">
          {brokersQuery.isError ? (
            <p className="p-3 text-xs text-[var(--red)]">{brokersQuery.error.message}</p>
          ) : listQuery.isError ? (
            <p className="p-3 text-xs text-[var(--red)]">{listQuery.error.message}</p>
          ) : listQuery.isLoading ? (
            <p className="p-3 text-xs text-[var(--text3)]">Loading {broker || 'brokers'}...</p>
          ) : (
            <table className="w-full border-collapse text-left">
              <thead className="sticky top-0 bg-[var(--s2)] text-[10px] uppercase tracking-wide text-[var(--text3)]">
                <tr>
                  <th className="px-2 py-1 font-semibold">Name</th>
                  <th className="px-2 py-1 font-semibold">Size</th>
                  <th className="w-16 px-2 py-1 font-semibold" />
                </tr>
              </thead>
              <tbody>
                {path ? (
                  <tr>
                    <td colSpan={3}>
                      <button
                        type="button"
                        className="w-full px-2 py-1 text-left font-mono-dm text-[11px] text-[var(--text2)] hover:bg-[var(--s2)]"
                        onClick={() => openFolder(parentPath(path))}
                      >
                        ..
                      </button>
                    </td>
                  </tr>
                ) : null}
                {folders.map((folder) => (
                  <FolderRow
                    key={folder.path}
                    folder={folder}
                    onOpen={() => openFolder(folder.path)}
                    onDelete={() => {
                      if (!window.confirm(`Delete ${folder.path} and everything inside it from ${writeBroker}?`)) return
                      void run(() => deleteMediaFolder(folder.path, writeBroker), `Deleted ${folder.path}`)
                    }}
                  />
                ))}
                {files.map((file) => (
                  <tr
                    key={file.path}
                    className={selected?.path === file.path ? 'bg-[var(--pur-dim)]' : 'hover:bg-[var(--s2)]'}
                  >
                    <td>
                      <button
                        type="button"
                        className="w-full truncate px-2 py-1 text-left font-mono-dm text-[11px] text-[var(--text)]"
                        onClick={() => {
                          setSelected(file)
                          setMoveTo(file.path)
                          setPresence(null)
                        }}
                      >
                        {file.name}
                      </button>
                    </td>
                    <td className="px-2 font-mono-dm text-[10px] text-[var(--text3)]">{formatSize(file.size)}</td>
                    <td className="px-2 text-right">
                      <button
                        type="button"
                        className="text-[11px] text-[var(--text3)] hover:text-[var(--red)]"
                        onClick={() => {
                          if (!window.confirm(`Delete ${file.path} from ${writeBroker}?`)) return
                          if (selected?.path === file.path) setSelected(null)
                          void run(() => deleteMediaFile(file.path, writeBroker), `Deleted ${file.path}`)
                        }}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
                {folders.length === 0 && files.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-2 py-4 text-xs text-[var(--text3)]">
                      Empty folder.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          )}
          {listQuery.data?.next_token ? (
            <button
              type="button"
              className="act-btn m-2 h-7 px-2 text-[11px]"
              onClick={() => setPageToken(listQuery.data?.next_token ?? '')}
            >
              Next page
            </button>
          ) : null}
        </div>

        <aside className="flex min-h-0 flex-col gap-2 overflow-auto rounded-lg border border-[var(--border)] bg-[var(--s1)] p-3">
          {selected ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <p className="truncate font-mono-dm text-[11px] text-[var(--text)]" title={selected.path}>
                  {selected.path}
                </p>
                <span className="shrink-0 text-[10px] text-[var(--text3)]">{formatSize(selected.size)}</span>
              </div>
              <MediaPreview broker={broker} path={selected.path} alt={selected.name} />
              <button
                type="button"
                className="truncate text-left font-mono-dm text-[10px] text-[var(--text3)] hover:text-[var(--text)]"
                title={selected.url}
                onClick={() => void navigator.clipboard.writeText(selected.url)}
              >
                Copy public URL
              </button>
              <form
                className="flex gap-1"
                onSubmit={(e) => {
                  e.preventDefault()
                  const to = moveTo.trim()
                  if (!to || to === selected.path) return
                  void run(async () => {
                    const result = await moveMedia(selected.path, to, writeBroker)
                    setSelected(null)
                    return result
                  }, `Moved to ${to}`)
                }}
              >
                <input
                  value={moveTo}
                  onChange={(e) => setMoveTo(e.target.value)}
                  aria-label="Move to path"
                  className={`${controlClass} min-w-0 flex-1`}
                />
                <button type="submit" className="act-btn h-7 shrink-0 px-2 text-[11px]">
                  Move
                </button>
              </form>
              <div className="flex flex-wrap gap-1">
                <button
                  type="button"
                  className="act-btn h-7 px-2 text-[11px]"
                  onClick={() =>
                    void run(async () => {
                      const result = await findMediaFile(selected.path, 'all')
                      setPresence(result)
                      return result
                    }, 'Checked')
                  }
                >
                  Where
                </button>
                <button
                  type="button"
                  className="act-btn h-7 px-2 text-[11px]"
                  onClick={() =>
                    void run(
                      () => replicateMedia(selected.path, broker, writeBroker),
                      `Copied from ${broker}`,
                    )
                  }
                >
                  Copy to checked
                </button>
              </div>
              {presence ? (
                <ul className="space-y-0.5 font-mono-dm text-[10px] text-[var(--text2)]">
                  {Object.entries(presence.brokers ?? {}).map(([slug, item]) => (
                    <li key={slug}>
                      {slug} {item.ok ? (item.exists === false ? 'missing' : 'ok') : item.error || 'failed'}
                    </li>
                  ))}
                </ul>
              ) : null}
            </>
          ) : (
            <p className="text-xs text-[var(--text3)]">
              Select a file to preview it. Upload writes one image into {writeBroker || 'the selected brokers'}.
              {broker && brokers.find((item) => item.slug === broker)
                ? ` ${broker} bucket ${brokers.find((item) => item.slug === broker)?.bucket}.`
                : ''}
            </p>
          )}
        </aside>
      </div>
    </section>
  )
}

function FolderRow({
  folder,
  onOpen,
  onDelete,
}: {
  folder: MediaFolder
  onOpen: () => void
  onDelete: () => void
}) {
  return (
    <tr className="hover:bg-[var(--s2)]">
      <td>
        <button
          type="button"
          className="w-full truncate px-2 py-1 text-left font-mono-dm text-[11px] text-[var(--text)]"
          onClick={onOpen}
        >
          {folder.name}/
        </button>
      </td>
      <td />
      <td className="px-2 text-right">
        <button type="button" className="text-[11px] text-[var(--text3)] hover:text-[var(--red)]" onClick={onDelete}>
          Delete
        </button>
      </td>
    </tr>
  )
}
