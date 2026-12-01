import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useDashboard } from '../../context/DashboardContext'
import { quickLoginForPartner } from '../../lib/quickLogin'
import { generateTotp } from '../../lib/totp'
import { Badge, Pill, SectionHeader } from '../ui/Shared'

const inputClass =
  'h-9 w-full rounded-lg border border-[var(--border2)] bg-[var(--s2)] px-3 text-sm text-[var(--text)] outline-none transition-colors focus:border-[var(--live)]'

const SELECTED_CLIENT_LOGIN_PATH = '/v2/active_users/selected_client/login'

const PARTNER_APIS = [
  { id: 'smc', label: 'SMC', environment: 'prod', brokerName: 'smcodin', apiUrl: 'https://api.algoai.smctradeonline.com' },
  { id: 'tradebulls', label: 'Tradebulls', environment: 'prod', brokerName: 'tradebulls', apiUrl: 'https://api.aptalgo.tradebulls.in' },
  { id: 'tradesmart', label: 'Tradesmart', environment: 'prod', brokerName: 'tradesmart', apiUrl: 'https://api.smartalgo.tradesmartonline.in' },
  { id: 'devclients', label: 'Dev clients (Navia)', environment: 'dev', brokerName: 'navia', apiUrl: 'https://api.dev.atoms.trade' },
  { id: 'bajaj', label: 'Bajaj', environment: 'prod', brokerName: 'bajaj', apiUrl: 'https://api.algotrade.bajajbroking.in' },
  { id: 'navia', label: 'Navia', environment: 'prod', brokerName: 'navia', apiUrl: 'https://api.algotrade.navia.co.in' },
  { id: 'bajaj-trial', label: 'Bajaj trial', environment: 'prod', brokerName: 'navia', apiUrl: 'https://api.bajaj.atoms.trade' },
  { id: 'new-test', label: 'New test (Apt)', environment: 'dev', brokerName: 'tradebulls', apiUrl: 'https://api.webtest.apt.trading' },
  { id: 'stoxkart', label: 'Stoxkart', environment: 'prod', brokerName: 'stoxkart', apiUrl: 'https://api.stoxkart.atoms.trade' },
  { id: 'moneysukh', label: 'Moneysukh', environment: 'prod', brokerName: 'moneysukh', apiUrl: 'https://api.algo360.moneysukh.com' },
  { id: 'globecapital', label: 'Globe Capital', environment: 'prod', brokerName: 'globe', apiUrl: 'https://api.aialgo.globecapitalonline.com' },
  { id: 'custom', label: 'Custom URL', environment: '', brokerName: '', apiUrl: '' },
] as const

const SAVED_PARTNERS = PARTNER_APIS.filter((partner) => quickLoginForPartner(partner.id))

function selectedClientLoginUrl(apiUrl: string): string {
  const base = apiUrl.trim().replace(/\/$/, '')
  return base ? `${base}${SELECTED_CLIENT_LOGIN_PATH}` : ''
}

export function InternalUserRedirectPanel() {
  const { authEmail } = useDashboard()
  const [partnerId, setPartnerId] = useState<(typeof PARTNER_APIS)[number]['id']>('tradebulls')
  const [customUrl, setCustomUrl] = useState('')
  const [userId, setUserId] = useState('')
  const [password, setPassword] = useState('')
  const [otp, setOtp] = useState('')
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null)
  const [inputError, setInputError] = useState<string | null>(null)
  const [resultMessage, setResultMessage] = useState('Waiting.')
  const [bulkIds, setBulkIds] = useState<string[]>(() => SAVED_PARTNERS.map((partner) => partner.id))
  const [bulkCodes, setBulkCodes] = useState<Record<string, { code: string; secondsLeft: number }>>({})
  const [pendingId, setPendingId] = useState<string | null>(SAVED_PARTNERS[0]?.id ?? null)
  const [lastOpenedLabel, setLastOpenedLabel] = useState<string | null>(null)
  const openButtons = useRef<Record<string, HTMLButtonElement | null>>({})
  const isInternalUser = authEmail?.toLowerCase().endsWith('@apt.trading') ?? false
  const savedLogin = quickLoginForPartner(partnerId)
  const selectedPartner = PARTNER_APIS.find((partner) => partner.id === partnerId) ?? PARTNER_APIS[0]
  const apiUrl =
    partnerId === 'custom' ? customUrl.trim() : selectedClientLoginUrl(selectedPartner.apiUrl)

  useEffect(() => {
    const saved = quickLoginForPartner(partnerId)
    if (!saved) {
      setUserId('')
      setPassword('')
      setOtp('')
      setSecondsLeft(null)
      return
    }

    let cancelled = false
    setUserId(saved.userId)
    setPassword(saved.password)

    const refreshCode = async () => {
      const next = await generateTotp(saved.totpSecret)
      if (cancelled) return
      setOtp(next.code)
      setSecondsLeft(next.secondsLeft)
    }

    void refreshCode()
    const timer = window.setInterval(() => void refreshCode(), 1000)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [partnerId])

  useEffect(() => {
    if (SAVED_PARTNERS.length === 0) return
    let cancelled = false

    const refreshCodes = async () => {
      const entries = await Promise.all(
        SAVED_PARTNERS.map(async (partner) => {
          const saved = quickLoginForPartner(partner.id)
          if (!saved) return null
          const next = await generateTotp(saved.totpSecret)
          return [partner.id, next] as const
        }),
      )
      if (cancelled) return
      setBulkCodes(Object.fromEntries(entries.filter((entry) => entry !== null)))
    }

    void refreshCodes()
    const timer = window.setInterval(() => void refreshCodes(), 1000)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [])

  useEffect(() => {
    setPendingId((pending) => {
      if (pending && bulkIds.includes(pending)) return pending
      return SAVED_PARTNERS.find((partner) => bulkIds.includes(partner.id))?.id ?? null
    })
  }, [bulkIds])

  const validate = (): boolean => {
    if (!isInternalUser) {
      setInputError('Only internal users can run selected-client redirect.')
      return false
    }
    if (!apiUrl.trim()) {
      setInputError('API URL is required.')
      return false
    }
    if (!userId.trim()) {
      setInputError('User ID is required.')
      return false
    }
    if (!password.trim()) {
      setInputError('Password is required.')
      return false
    }
    if (!otp.trim()) {
      setInputError('OTP is required.')
      return false
    }
    setInputError(null)
    return true
  }

  const onFollowRedirect = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!validate()) return
    const form = e.currentTarget
    setResultMessage('Posting form in a new tab. This page stays open.')
    form.target = '_blank'
    form.submit()
  }

  const toggleBulk = (id: string) => {
    setBulkIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    )
    setInputError(null)
  }

  const focusNextOpen = (currentId: string) => {
    const ordered = SAVED_PARTNERS.filter((partner) => bulkIds.includes(partner.id))
    const start = ordered.findIndex((partner) => partner.id === currentId)
    const current = SAVED_PARTNERS.find((partner) => partner.id === currentId)
    for (let index = start + 1; index < ordered.length; index += 1) {
      const next = ordered[index]
      const button = openButtons.current[next.id]
      if (!button || button.disabled) continue
      window.setTimeout(() => button.focus(), 0)
      setPendingId(next.id)
      setLastOpenedLabel(current?.label ?? 'broker')
      return
    }
    setPendingId(null)
    setLastOpenedLabel(current?.label ?? 'broker')
  }

  const runInspect = async () => {
    if (!validate()) return

    setResultMessage('Sending JSON POST with redirect: manual...')

    try {
      const res = await fetch(apiUrl.trim(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        redirect: 'manual',
        body: JSON.stringify({
          user_id: userId.trim(),
          password,
          otp: otp.trim(),
        }),
      })

      const lines: string[] = [
        `type: ${res.type}`,
        `status: ${res.status}`,
        `ok: ${String(res.ok)}`,
        `url: ${res.url}`,
        `location header: ${res.headers.get('location') || '(not exposed to script)'}`,
      ]

      if (res.type === 'opaqueredirect' || res.status === 0) {
        lines.push('', 'Opaque 302. Use "Follow redirect" to land on target app.')
      } else {
        const text = await res.text()
        lines.push('', text.slice(0, 800))
      }

      setResultMessage(lines.join('\n'))
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      setResultMessage(`Request failed: ${message}`)
    }
  }

  const checkedPartners = SAVED_PARTNERS.filter((partner) => bulkIds.includes(partner.id))
  const pendingPartner = checkedPartners.find((partner) => partner.id === pendingId) ?? null
  const queueStatus = !isInternalUser
    ? 'Sign in with an @apt.trading account to open broker logins.'
    : checkedPartners.length === 0
      ? 'Select at least one broker.'
      : lastOpenedLabel && pendingPartner
        ? `Opened ${lastOpenedLabel}. Press Enter to open ${pendingPartner.label}.`
        : lastOpenedLabel
          ? `Opened ${lastOpenedLabel}. That was the last selected broker.`
          : `Start with ${pendingPartner?.label ?? 'the first broker'}. Press Enter for each one after it.`

  return (
    <section className="mx-auto max-w-6xl">
      <SectionHeader
        title="Internal User Redirect"
        titleColor="var(--live)"
        badge={<Badge variant="live">Access</Badge>}
        lineColor="var(--live-bd)"
      />

      {!isInternalUser ? (
        <p className="mb-4 rounded-lg border border-[var(--amb-bd)] bg-[var(--amb-dim)] px-3 py-2 text-sm text-[var(--amber)]">
          This page is limited to internal users (`@apt.trading`).
        </p>
      ) : null}

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(320px,0.75fr)]">
        <div className="rounded-[var(--rlg)] border border-[var(--border)] bg-[var(--s1)] p-4 sm:p-5">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text)]">Saved brokers</h2>
              <p className="mt-1 max-w-xl text-xs leading-relaxed text-[var(--text2)]">{queueStatus}</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="act-btn"
                disabled={!isInternalUser || SAVED_PARTNERS.length === 0}
                onClick={() => setBulkIds(SAVED_PARTNERS.map((partner) => partner.id))}
              >
                Select all
              </button>
              <button
                type="button"
                className="act-btn"
                disabled={!isInternalUser || bulkIds.length === 0}
                onClick={() => {
                  setBulkIds([])
                  setLastOpenedLabel(null)
                }}
              >
                Clear
              </button>
            </div>
          </div>

          {checkedPartners.length > 0 ? (
            <ol className="mb-4 flex flex-wrap gap-1.5" aria-label="Open order">
              {checkedPartners.map((partner, index) => (
                <li key={partner.id}>
                  <Pill variant={partner.id === pendingId ? 'green' : 'gray'}>
                    {index + 1}. {partner.label}
                  </Pill>
                </li>
              ))}
            </ol>
          ) : null}

          {SAVED_PARTNERS.length === 0 ? (
            <p className="text-sm text-[var(--text3)]">No saved broker logins are configured.</p>
          ) : (
            <div className="flex flex-col gap-2">
              {SAVED_PARTNERS.map((partner) => {
                const saved = quickLoginForPartner(partner.id)
                const code = bulkCodes[partner.id]
                const checked = bulkIds.includes(partner.id)
                const isNext = partner.id === pendingId
                const seconds = code?.secondsLeft ?? 0
                return (
                  <div
                    key={partner.id}
                    className={`flex flex-col gap-3 rounded-xl border px-3 py-3 sm:flex-row sm:items-center ${
                      isNext
                        ? 'border-[var(--live-bd)] bg-[var(--live-dim)]'
                        : 'border-[var(--border2)] bg-[var(--s2)]'
                    } ${checked ? '' : 'opacity-55'}`}
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <input
                        type="checkbox"
                        className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer"
                        checked={checked}
                        disabled={!isInternalUser}
                        aria-label={`Include ${partner.label}`}
                        onChange={() => toggleBulk(partner.id)}
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-[var(--text)]">{partner.label}</span>
                          <Pill variant={partner.environment === 'prod' ? 'green' : 'amber'}>
                            {partner.environment}
                          </Pill>
                          {isNext ? <Pill variant="blue">Next</Pill> : null}
                        </div>
                        <p className="mt-1 truncate text-xs text-[var(--text3)]">
                          {saved?.userId ?? 'No saved user'} · {partner.brokerName}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-3 sm:justify-end">
                    <div className="w-20 shrink-0 text-right">
                      <div className="font-mono-dm text-base font-semibold tracking-[0.14em] text-[var(--text)]">
                        {code?.code ?? '------'}
                      </div>
                      <div className="mt-1 ml-auto h-1 w-16 overflow-hidden rounded-full bg-[var(--border2)]">
                        <div
                          className="h-full bg-[var(--live)]"
                          style={{ width: `${(seconds / 30) * 100}%` }}
                        />
                      </div>
                      <div className="mt-1 text-[10px] text-[var(--text3)]">{code ? `${seconds}s` : '—'}</div>
                    </div>
                    <form
                      method="post"
                      action={saved ? selectedClientLoginUrl(partner.apiUrl) : undefined}
                      target={`apthq-login-${partner.id}`}
                      onSubmit={() => focusNextOpen(partner.id)}
                    >
                      <input type="hidden" name="user_id" value={saved?.userId ?? ''} />
                      <input type="hidden" name="password" value={saved?.password ?? ''} />
                      <input type="hidden" name="otp" value={code?.code ?? ''} />
                      <button
                        ref={(node) => {
                          openButtons.current[partner.id] = node
                        }}
                        type="submit"
                        className="btn-csv h-9 px-3.5"
                        disabled={!isInternalUser || !saved || !code?.code}
                      >
                        Open
                      </button>
                    </form>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        <div className="rounded-[var(--rlg)] border border-[var(--border)] bg-[var(--s1)] p-4 sm:p-5">
          <h2 className="text-sm font-semibold text-[var(--text)]">Manual login</h2>
          <p className="mt-1 mb-4 text-xs leading-relaxed text-[var(--text2)]">
            {savedLogin
              ? `Saved login is filled in. The code refreshes in ${secondsLeft ?? '—'}s.`
              : 'No saved login for this partner. Enter the client user, password, and code.'}
          </p>

          <form
            method="post"
            action={apiUrl.trim()}
            target="_blank"
            rel="noopener noreferrer"
            onSubmit={onFollowRedirect}
          >
            <label className="mb-3 block text-[10px] font-semibold uppercase tracking-wide text-[var(--text3)]">
              Partner
              <select
                className={`${inputClass} mt-1.5`}
                value={partnerId}
                disabled={!isInternalUser}
                onChange={(e) => {
                  setPartnerId(e.target.value as (typeof PARTNER_APIS)[number]['id'])
                  setInputError(null)
                }}
              >
                {PARTNER_APIS.map((partner) => (
                  <option key={partner.id} value={partner.id}>
                    {partner.id === 'custom'
                      ? partner.label
                      : `${partner.label} · ${partner.environment} · ${partner.brokerName}`}
                  </option>
                ))}
              </select>
            </label>

            <label className="mb-4 block text-[10px] font-semibold uppercase tracking-wide text-[var(--text3)]">
              API URL
              <input
                className={`${inputClass} mt-1.5 font-mono-dm text-xs`}
                value={partnerId === 'custom' ? customUrl : apiUrl}
                readOnly={partnerId !== 'custom'}
                disabled={!isInternalUser}
                onChange={(e) => {
                  setCustomUrl(e.target.value)
                  setInputError(null)
                }}
                placeholder="https://api.example.com/v2/active_users/selected_client/login"
              />
            </label>

            <div className="grid gap-3">
              <label className="block text-[10px] font-semibold uppercase tracking-wide text-[var(--text3)]">
                Client user
                <input
                  name="user_id"
                  className={`${inputClass} mt-1.5 font-mono-dm`}
                  value={userId}
                  disabled={!isInternalUser}
                  onChange={(e) => {
                    setUserId(e.target.value)
                    setInputError(null)
                  }}
                  placeholder="user id"
                />
              </label>
              <label className="block text-[10px] font-semibold uppercase tracking-wide text-[var(--text3)]">
                Password
                <input
                  name="password"
                  type="password"
                  className={`${inputClass} mt-1.5 font-mono-dm`}
                  value={password}
                  disabled={!isInternalUser}
                  onChange={(e) => {
                    setPassword(e.target.value)
                    setInputError(null)
                  }}
                  placeholder="••••••••"
                  autoComplete="off"
                />
              </label>
              <label className="block text-[10px] font-semibold uppercase tracking-wide text-[var(--text3)]">
                Authenticator code
                <input
                  name="otp"
                  className={`${inputClass} mt-1.5 font-mono-dm tracking-[0.2em]`}
                  value={otp}
                  disabled={!isInternalUser}
                  onChange={(e) => {
                    setOtp(e.target.value)
                    setInputError(null)
                  }}
                  placeholder="000000"
                  inputMode="numeric"
                />
              </label>
            </div>

            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <button type="submit" className="btn-csv h-9 flex-1 justify-center" disabled={!isInternalUser}>
                Open in new tab
              </button>
              <button
                type="button"
                className="act-btn h-9 flex-1 justify-center"
                disabled={!isInternalUser}
                onClick={() => void runInspect()}
              >
                Inspect redirect
              </button>
            </div>
          </form>

          {inputError ? (
            <p className="mt-3 text-xs text-[var(--red)]" role="alert">
              {inputError}
            </p>
          ) : null}
          <div className="mt-4">
            <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--text3)]">
              Response
            </p>
            <pre className="m-0 max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-[var(--border2)] bg-[var(--s2)] p-3 font-mono-dm text-[11px] leading-snug text-[var(--text2)]">
              {resultMessage}
            </pre>
          </div>
        </div>
      </div>
    </section>
  )
}
