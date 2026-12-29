import { useSyncExternalStore } from 'react'
import { RefreshCw } from 'lucide-react'
import {
  applySnapshot,
  validateSnapshot,
  useLocalUpdates,
  prepareLists,
  currentSources,
  feedCount,
  override,
} from './reputation.ts'
const consent = 'aegis.listChecks.v1'
const frequent = 'aegis.sixHourChecks.v1'
let sixHours = false
const listeners = new Set<() => void>()
let revision = 0
let pending: ReturnType<typeof validateSnapshot> | undefined
let busy = false,
  notice = '',
  daily = false
function subscribe(fn: () => void) {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}
function update() {
  revision++
  listeners.forEach((fn) => fn())
  window.dispatchEvent(new Event('aegis-lists'))
}
export function useUpdates() {
  useSyncExternalStore(subscribe, () => revision)
}
function record(enabled: boolean, last = 0) {
  try {
    if (enabled) localStorage.setItem(consent, String(last))
    else {
      localStorage.removeItem(consent)
      sixHours = false
      localStorage.removeItem(frequent)
    }
    daily = enabled
  } catch {
    notice = 'Browser storage is unavailable. The preference could not be changed.'
  }
  update()
}
async function perform(task: () => Promise<void>) {
  if (busy) return
  busy = true
  notice = ''
  update()
  try {
    await task()
  } catch {
    notice =
      'Could not verify or save these lists. Your current checks still work. Try again later or use the project updater.'
  } finally {
    busy = false
    update()
  }
}
function check() {
  return perform(async () => {
    pending = undefined
    if (daily) record(true, Date.now())
    const result = await fetch('/api/warning-update', {
      method: 'POST',
      body: '{}',
      headers: { 'Content-Type': 'application/json', 'X-Aegis': '1' },
      cache: 'no-store',
      credentials: 'omit',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      signal: AbortSignal.timeout(50000),
    })
    if (!result.ok) throw Error()
    const snapshot = validateSnapshot(await result.json())
    const newer = currentSources.some((s) =>
      snapshot.sources.some((next) => next.name === s.name && next.date > s.date),
    )
    if (!newer) {
      notice = 'No newer snapshot found.'
      return
    }
    pending = snapshot
    notice = 'New lists are ready for your review.'
  })
}
export async function initializeLists() {
  await prepareLists()
  if (!useLocalUpdates()) return
  const refresh = () => {
    try {
      const value = localStorage.getItem(consent)
      daily = value !== null
      sixHours = daily && localStorage.getItem(frequent) === 'yes'
      const period = (sixHours ? 6 : 24) * 3600000
      if (daily && !busy && !pending && Date.now() - Number(value) >= period) void check()
    } catch {
      /* No automatic retrieval without saved consent. */
    }
  }
  refresh()
  window.setInterval(refresh, 3600000)
}
export function WarningUpdates() {
  useUpdates()
  if (!useLocalUpdates()) return null
  return (
    <details className="directory updates">
      <summary>
        <RefreshCw size={17} /> Warning list updates {pending && <small>Review available</small>}
      </summary>
      <p>
        The local server downloads public lists from CERT Polska and PhishDestroy. Those services can see
        the server’s network address. Your submissions and browsing history stay here.
      </p>
      <p>
        {override ? 'Browser update' : 'Bundled snapshot'} with {feedCount.toLocaleString()} entries.
        Changes apply to this browser. Other open tabs need a reload. Use the project updater for the
        extension and native builds.
      </p>
      <label className="auto-update">
        <input
          type="checkbox"
          checked={daily}
          disabled={busy}
          onChange={(e) => {
            const on = e.target.checked
            record(on)
            if (on && daily) void check()
          }}
        />
        Check for updates while Aegis is open. Ask before applying.
      </label>
      {daily && (
        <label className="auto-update">
          <input
            type="checkbox"
            checked={sixHours}
            disabled={busy}
            onChange={(e) => {
              try {
                const on = e.target.checked
                if (on) localStorage.setItem(frequent, 'yes')
                else localStorage.removeItem(frequent)
                sixHours = on
              } catch {
                notice = 'Could not change the update schedule.'
              }
              update()
            }}
          />
          Check every six hours instead of daily
        </label>
      )}
      <div className="resultActions">
        <button className="secondary" disabled={busy} onClick={() => void check()}>
          Check for updates
        </button>
        {override && (
          <button
            className="how"
            disabled={busy}
            onClick={() =>
              void perform(async () => {
                await applySnapshot(null)
                pending = undefined
                notice = 'Bundled snapshot restored.'
              })
            }
          >
            Restore bundled lists
          </button>
        )}
      </div>
      <p role="status">{busy ? 'Checking warning lists…' : notice}</p>
      {pending && (
        <div className="review-box">
          {pending.sources.map((s) => (
            <p key={s.name}>
              <strong>{s.name}</strong> from {new Date(s.date).toLocaleString()},{' '}
              {currentSources.find((old) => old.name === s.name)?.count.toLocaleString()} →{' '}
              {s.count.toLocaleString()} entries
            </p>
          ))}
          <div className="resultActions">
            <button
              className="secondary"
              disabled={busy}
              onClick={() =>
                void perform(async () => {
                  if (pending) await applySnapshot(pending)
                  pending = undefined
                  notice = 'New warning lists applied.'
                })
              }
            >
              Apply updated lists
            </button>
            <button
              className="how"
              disabled={busy}
              onClick={() => {
                pending = undefined
                notice = 'Current lists retained.'
                update()
              }}
            >
              Keep current lists
            </button>
          </div>
        </div>
      )}
    </details>
  )
}
