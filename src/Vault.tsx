import { android, saveDocument } from './deviceFiles.ts'
import { useState, useEffect, useRef } from 'react'
import { LockKeyhole, Trash2 } from 'lucide-react'
import { kinds, labels, signals, type Report } from './signals.ts'
type Entry = {
  alias: string
  verified: boolean
  date: number
  kind: Report['kind']
  level: Report['level']
  reasons: Report['reasons']
}
const store = 'aegis.profiles.v1'
const encode = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
const decode = (s: string) => {
  if (!/^(?:[a-f0-9]{2})+$/.test(s)) throw Error()
  return Uint8Array.from(s.match(/../g)!, (v) => parseInt(v, 16))
}
const utf = new TextEncoder()
async function derive(pass: string, salt: Uint8Array<ArrayBuffer>) {
  const key = await crypto.subtle.importKey('raw', utf.encode(pass), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 600000, hash: 'SHA-256' },
    key,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}
async function openVault(raw: string, pass: string) {
  if (raw.length > 2000000) throw Error()
  const salt = raw ? decode(raw.slice(0, 32)) : crypto.getRandomValues(new Uint8Array(16))
  const key = await derive(pass, salt)
  let entries: Entry[] = []
  if (raw) {
    const data = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: decode(raw.slice(32, 56)) },
      key,
      decode(raw.slice(56)),
    )
    entries = JSON.parse(new TextDecoder().decode(data))
    if (
      !Array.isArray(entries) ||
      entries.length > 500 ||
      entries.some(
        (e) =>
          typeof e.alias !== 'string' ||
          e.alias.length > 40 ||
          typeof e.verified !== 'boolean' ||
          !Number.isFinite(e.date) ||
          !kinds.includes(e.kind) ||
          !Object.hasOwn(labels, e.level) ||
          !Array.isArray(e.reasons) ||
          e.reasons.some((s) => !Object.hasOwn(signals, s)),
      )
    )
      throw Error()
  }
  return { entries, key, salt, raw }
}
type Open = Awaited<ReturnType<typeof openVault>>
export function Vault({ report, done }: { report: Report | null; done: () => void }) {
  const [vault, setVault] = useState<Open | null>(null)
  const [pass, setPass] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [alias, setAlias] = useState('')
  const [verified, setVerified] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [exists, setExists] = useState(() => {
    try {
      return !!localStorage.getItem(store)
    } catch {
      return false
    }
  })
  const generation = useRef(0)
  function lock() {
    generation.current++
    setVault(null)
    setPass('')
    setAlias('')
    setError('')
    setVerified(false)
    setBusy(false)
  }
  useEffect(() => {
    const close = () => {
      if (document.hidden) lock()
    }
    const sync = (event: StorageEvent) => {
      if (event.key !== null && event.key !== store) return
      lock()
      setFile(null)
      setExists(!!localStorage.getItem(store))
      setError('Profiles changed in another tab. Unlock again to see the latest version.')
    }
    window.addEventListener('storage', sync)
    document.addEventListener('visibilitychange', close)
    return () => {
      generation.current++
      window.removeEventListener('storage', sync)
      document.removeEventListener('visibilitychange', close)
    }
  }, [])
  async function unlock() {
    const id = generation.current
    setBusy(true)
    setError('')
    try {
      if (pass.length < 12) throw Error()
      if (file && file.size > 2000000) throw Error()
      const current = localStorage.getItem(store) || ''
      if (file && current) throw Error()
      const raw = file ? await file.text() : current
      if (file && !raw) throw Error()
      const state = await openVault(raw, pass)
      if (id !== generation.current) return
      if ((localStorage.getItem(store) || '') !== current) throw Error()
      if (file) {
        localStorage.setItem(store, raw)
        setExists(true)
        setFile(null)
      }
      setPass('')
      setVault(state)
    } catch {
      setError('Use at least 12 characters. Check the passphrase, backup and storage permissions.')
    } finally {
      setBusy(false)
    }
  }
  async function save(entries: Entry[]) {
    if (!vault) return
    const id = generation.current
    setBusy(true)
    setError('')
    try {
      if (entries.length > 500) throw Error()
      const iv = crypto.getRandomValues(new Uint8Array(12))
      const bytes = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv },
        vault.key,
        utf.encode(JSON.stringify(entries)),
      )
      if (id !== generation.current) return
      if ((localStorage.getItem(store) || '') !== vault.raw) throw Error()
      const raw = encode(vault.salt) + encode(iv) + encode(new Uint8Array(bytes))
      if (raw.length > 2000000) throw Error()
      localStorage.setItem(store, raw)
      setExists(true)
      if (entries.length > vault.entries.length) done()
      setVault({ ...vault, raw, entries })
      setAlias('')
      setVerified(false)
    } catch {
      setError('Unable to save. Check storage, the 500-entry limit or changes in another tab.')
    } finally {
      setBusy(false)
    }
  }
  function remove() {
    if (confirm('Permanently delete every encrypted profile on this device?')) {
      localStorage.removeItem(store)
      setExists(false)
      lock()
    }
  }
  const [expanded, setExpanded] = useState(!!report)
  return (
    <details
      className="panel results vault"
      open={expanded}
      onToggle={(e) => {
        setExpanded(e.currentTarget.open)
        if (!e.currentTarget.open) lock()
      }}
    >
      <summary>
        <LockKeyhole size={17} /> Private trust profiles{' '}
        {report ? '· Add ' + report.kind + ' check' : ''}
      </summary>
      <p>
        Group your own checks by a nickname. Verification records what you confirmed independently. No
        public scores. The encrypted file can be backed up or opened on another device.
      </p>
      {!vault ? (
        <>
          <label>
            Profile passphrase
            <input
              type="password"
              autoComplete="off"
              value={pass}
              onChange={(e) => setPass(e.target.value)}
              placeholder="12+ characters · no recovery"
            />
          </label>
          {!exists && (
            <label>
              Optional encrypted backup
              <input
                type="file"
                accept=".aegis"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />
            </label>
          )}
          <button className="secondary" disabled={busy} onClick={unlock}>
            {exists ? 'Unlock profiles' : file ? 'Import backup' : 'Start private profiles'}
          </button>
        </>
      ) : (
        <>
          {report && (
            <>
              <label>
                Nickname
                <input
                  type="text"
                  autoComplete="off"
                  maxLength={40}
                  value={alias}
                  list="aliases"
                  onChange={(e) => setAlias(e.target.value)}
                />
              </label>
              <datalist id="aliases">
                {[...new Set(vault.entries.map((e) => e.alias))].map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </datalist>
              <label>
                <input
                  type="checkbox"
                  checked={verified}
                  onChange={(e) => setVerified(e.target.checked)}
                />{' '}
                I independently verified the identity for this request.
              </label>
              <button
                className="secondary"
                disabled={busy || !alias.trim()}
                onClick={async () => {
                  const { kind, date, level, reasons } = report
                  await save([
                    { alias: alias.trim(), verified, kind, date, level, reasons },
                    ...vault.entries,
                  ])
                }}
              >
                Save to profile
              </button>
            </>
          )}
          {!report && !vault.entries.length && (
            <p>
              Run a check, then choose Add to private trust profile. Your first entry creates the
              encrypted store.
            </p>
          )}
          {[...new Set(vault.entries.map((e) => e.alias))].map((name) => (
            <div key={name}>
              <h3>{name}</h3>
              <p className="fine">
                {vault.entries.filter((e) => e.alias === name && e.verified).length} of{' '}
                {vault.entries.filter((e) => e.alias === name).length} requests verified by you.{' '}
                {
                  vault.entries.filter(
                    (e) =>
                      e.alias === name &&
                      e.reasons.some((s) =>
                        ['payment', 'upi', 'taskFee', 'beneficiary', 'unusual'].includes(s),
                      ),
                  ).length
                }{' '}
                with payment indicators.{' '}
                {vault.entries.filter((e) => e.alias === name && e.reasons.includes('listed')).length}{' '}
                with a listed domain. Past checks cannot verify a new request.
              </p>
              {vault.entries.map(
                (e, i) =>
                  e.alias === name && (
                    <div key={i} className="spread">
                      <div>
                        {e.kind} · {labels[e.level][0]} · {e.verified ? 'Verified by you' : 'Unverified'}
                        <small>
                          {new Date(e.date).toLocaleDateString()} ·{' '}
                          {e.reasons.map((s) => signals[s][1]).join(', ') || 'No matched rules'}
                        </small>
                      </div>
                      <button
                        className="icon-btn"
                        disabled={busy}
                        aria-label="Remove entry"
                        onClick={() => save(vault.entries.filter((_, j) => i !== j))}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ),
              )}
            </div>
          ))}
          <div className="resultActions">
            <button className="secondary" onClick={lock}>
              Lock
            </button>
            {vault.raw && (android ? (
              <button className="how" onClick={() => saveDocument('profiles.aegis', vault.raw, 'application/octet-stream')}>
                Export encrypted backup
              </button>
            ) : (
              <a download="profiles.aegis" href={'data:application/octet-stream,' + vault.raw}>
                Export encrypted backup
              </a>
            ))}
          </div>
        </>
      )}
      {report && (
        <button className="how" onClick={done}>
          Dismiss check
        </button>
      )}
      {exists && (
        <button className="how urgent" disabled={busy} onClick={remove}>
          Delete all profiles
        </button>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </details>
  )
}
