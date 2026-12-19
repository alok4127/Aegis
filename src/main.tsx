import { Certificate } from './Certificate.tsx'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowUpRight,
  CircleUserRound,
  BookOpen,
  Check,
  ChevronRight,
  CircleHelp,
  Clipboard,
  Download,
  Upload,
  Gift,
  History,
  Info,
  Landmark,
  LifeBuoy,
  Link2,
  LockKeyhole,
  Mail,
  MessageSquare,
  Moon,
  Package,
  RotateCcw,
  ScanLine,
  ShieldAlert,
  ShieldCheck,
  Sun,
  X,
  Bookmark,
  Flag,
  CircleAlert,
  Monitor,
} from 'lucide-react'
import './style.css'
import './extra.css'
import './dashboard.css'
import { Coverage, CoverageDetails, Evidence } from './Coverage.tsx'
import { Shield, Users, Image, Mic, Video, CloudOff } from 'lucide-react'
import { validateFile, transcribe, enhanced, formats, isMedia, inspectMedia, predict } from './media.ts'
import { Guard, receiveShared, setupShare } from './Guard.tsx'
import { RecentChecks, SummaryList } from './Summaries.tsx'
import { Account } from './Account.tsx'
import { Practice } from './Practice.tsx'
import { initializeLists } from './Updates.tsx'
import { enabled as accountsEnabled } from './account.ts'
import { Vault } from './Vault.tsx'
import { kinds } from './signals.ts'
import { analyze, limit, type Destination } from './engine.ts'
import { signals, labels, nextSteps, type Kind, type Report } from './signals.ts'
import { Shield as HeroShield } from './Shield.tsx'
import { directory, inspectHeaders } from './identity.ts'
import { How, Privacy, Guide, TextActions } from './Guides.tsx'

const modes = [
  { kind: 'Message', icon: MessageSquare, placeholder: 'Paste a text message or conversation here…' },
  {
    kind: 'Email',
    icon: Mail,
    placeholder: 'Paste the email, including the sender and subject if available…',
  },
  { kind: 'Link', icon: Link2, placeholder: 'Paste a link or domain, e.g. example.com' },
] as const
const extraModes = [
  { kind: 'Image', icon: Image, placeholder: '' },
  { kind: 'Voice', icon: Mic, placeholder: '' },
  { kind: 'Video', icon: Video, placeholder: '' },
  { kind: 'Interaction', icon: Users, placeholder: 'Paste a conversation or describe what happened…' },
] as const
const examples = [
  {
    kind: 'Message',
    icon: Landmark,
    title: 'Bank alert',
    text: 'URGENT: Your bank account will be suspended within 2 hours. Update your KYC immediately at https://secure-bank-login.example/verify and enter your OTP.',
  },
  {
    kind: 'Email',
    icon: Package,
    title: 'Delivery notice',
    text: 'From: Parcel Service <support@delivery.example>\nReply-To: agent@billing.example\nSubject: Parcel on hold\n\nWe could not deliver your parcel. Pay a small delivery fee of ₹25 within 24 hours to confirm your address: https://parcel-fees.example/',
  },
  {
    kind: 'Link',
    icon: Gift,
    title: 'Prize giveaway',
    text: 'http://amaz0n-rewards.example/claim-prize',
  },
] as const
type Modal =
  | 'How it works'
  | 'Protection status'
  | 'Privacy'
  | 'Emergency help'
  | 'Delete history?'
  | 'Replace your draft?'
  | 'Check details'
  | 'Flag an incorrect result'
  | 'Appearance'
  | 'Share safety advice'
type Page = 'Account' | 'Check' | 'Guard' | 'History' | 'Safety guide'
const pages = [
  { name: 'Check', icon: ScanLine },
  { name: 'Guard', icon: Shield },
  { name: 'History', icon: History },
  { name: 'Safety guide', icon: BookOpen },
] as const
function download(data: unknown, name: string) {
  const a = document.createElement('a')
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
  )
  a.href = url
  a.download = 'aegis-' + name + '.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
function parseSummaries(raw: string): Report[] {
  const rows = JSON.parse(raw)
  if (!Array.isArray(rows)) throw Error()
  return rows.map((r) => {
    const { kind, level, date, links, reasons, partial, feed } = r
    if (
      !kinds.includes(kind) ||
      typeof level !== 'string' ||
      !Object.hasOwn(labels, level) ||
      !Number.isSafeInteger(date) ||
      date <= 0 ||
      date > 8640000000000000 ||
      !Number.isSafeInteger(links) ||
      links < 0 ||
      typeof partial !== 'boolean' ||
      !['available', 'expired', 'unavailable'].includes(feed) ||
      !Array.isArray(reasons) ||
      new Set(reasons).size !== reasons.length ||
      !reasons.every((s: unknown) => typeof s === 'string' && Object.hasOwn(signals, s))
    )
      throw Error()
    return { kind, level: level as Report['level'], date, links, reasons, partial, feed }
  })
}
function readHistory(): Report[] {
  try {
    return parseSummaries(localStorage.getItem('aegis.history') ?? '[]')
  } catch {
    /* Storage is optional. */
  }
  return []
}
function HistoryRestore({ saved, save }: { saved: Report[]; save: (rows: Report[]) => boolean }) {
  const picker = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<Report[]>([])
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const existing = new Set(saved.map((r) => r.date))
  const additions = pending.filter((r) => !existing.has(r.date))
  async function preview(file: File) {
    setLoading(true)
    setMessage('')
    setPending([])
    try {
      if (file.size > 10 * 1024 * 1024) throw Error()
      const rows = parseSummaries(await file.text())
      if (!rows.length || new Set(rows.map((r) => r.date)).size !== rows.length) throw Error()
      setPending(rows)
    } catch {
      setMessage('Choose a valid Aegis history JSON file up to 10 MB. Nothing was changed.')
    } finally {
      setLoading(false)
    }
  }
  return (
    <div className="restore">
      <input
        hidden
        type="file"
        ref={picker}
        accept=".json,application/json"
        aria-label="History backup"
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) void preview(file)
        }}
      />
      {pending.length ? (
        <>
          <p role="status">
            {additions.length} new · {pending.length - additions.length} already saved. Existing checks
            will stay as they are. Only restore exports you trust.
          </p>
          <div className="resultActions">
            {!!additions.length && (
              <button
                className="secondary"
                onClick={() => {
                  if (save([...saved, ...additions].sort((a, b) => b.date - a.date))) {
                    setMessage(
                      additions.length === 1
                        ? 'Restored 1 summary.'
                        : 'Restored ' + additions.length + ' summaries.',
                    )
                    setPending([])
                  }
                }}
              >
                Restore summaries
              </button>
            )}
            <button className="how" onClick={() => setPending([])}>
              Cancel
            </button>
          </div>
        </>
      ) : (
        <>
          <button className="how" disabled={loading} onClick={() => picker.current?.click()}>
            <Upload size={15} /> Import history
          </button>
          {message && <p role="status">{message}</p>}
        </>
      )}
    </div>
  )
}
function Dialog({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dlg = ref.current!
    dlg.showModal()
    return () => dlg.close()
  }, [])
  return (
    <dialog
      aria-labelledby="modal-title"
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="dialog-body">
        <div className="spread">
          <h2 id="modal-title">{title}</h2>
          <button className="icon-btn" aria-label="Close" onClick={close}>
            <X size={21} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
function DomainReview({ items }: { items: Destination[] }) {
  if (!items.length) return null
  const domains = Array.from(new Map(items.map((d) => [JSON.stringify(d), d])).values())
  return (
    <div className="domain-review">
      <h3>
        <Link2 size={18} /> Domains checked
      </h3>
      {domains.map((item, i) => (
        <div key={i} className="domain-row">
          <span className="domain-source">{item.source}</span>
          <bdi dir="ltr">{item.domain}</bdi>
          <span className={item.listed ? 'match' : item.warnings.length ? 'caution' : ''}>
            {item.listed
              ? 'Warning list match'
              : item.warnings.length
                ? signals[item.warnings[0]][1]
                : item.listed === null
                  ? 'List unavailable'
                  : 'No list match'}
          </span>
        </div>
      ))}
      <p className="fine">
        Only domains are shown. No page was visited. A missing match cannot establish safety. These
        details are excluded from history.
      </p>
    </div>
  )
}
function Details({ report: r, domains = [] }: { report: Report; domains?: Destination[] }) {
  const steps = nextSteps(r)
  const priority = r.level === 'high' || r.level === 'suspicious'
  const Icon =
    r.level === 'low'
      ? ShieldCheck
      : r.level === 'verify' || r.level === 'unknown'
        ? CircleHelp
        : ShieldAlert
  return (
    <>
      <div className={'verdict ' + r.level}>
        <Icon size={36} />
        <div>
          <h2>{labels[r.level][0]}</h2>
          <p>{labels[r.level][1]}</p>
        </div>
      </div>
      {priority && (
        <div className="priority">
          <ShieldCheck size={20} />
          <div>
            <strong>Aegis Protect · First step</strong>
            <p>{steps[0]}</p>
          </div>
        </div>
      )}
      <DomainReview items={domains} />
      {r.reasons.length > 0 && (
        <>
          <h3>Warning signs</h3>
          <div className="reasons">
            {r.reasons.map((id) => (
              <div key={id}>
                <CircleAlert size={18} />
                <div>
                  <strong>{signals[id][1]}</strong>
                  <p>{signals[id][2]}</p>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
      <h3>{priority ? 'Other precautions' : 'What to do next'}</h3>
      <ul>
        {steps.slice(priority ? 1 : 0).map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ul>
      <div className="note">
        {r.kind !== 'Link' && 'Selected English and regional language patterns. '}
        {r.links > 0 &&
          r.links +
            ' ' +
            (r.links === 1 ? 'address' : 'addresses') +
            ' checked. ' +
            (r.feed === 'available'
              ? 'Includes local CERT Polska and PhishDestroy lists. '
              : 'Domain list ' + r.feed + '. Coverage may be incomplete. ')}
        {r.partial && 'Some links could not be checked. The limit is 20 links plus sender domains. '}
        Links were not opened. Aegis cannot verify identity or rule out scams.
      </div>
    </>
  )
}
const themes = ['Dark', 'Light', 'System'] as const
type Theme = (typeof themes)[number]
function getTheme(): Theme {
  try {
    return themes.find((t) => t === localStorage.getItem('aegis.theme')) || 'Dark'
  } catch {
    return 'Dark'
  }
}
function Playback({ file, kind }: { file: File; kind: 'Voice' | 'Video' }) {
  const player = useRef<HTMLMediaElement | null>(null)
  const [position, setPosition] = useState(0)
  const [speed, setSpeed] = useState(1)
  function step(delta: number) {
    const current = player.current
    if (!current || !Number.isFinite(current.duration)) return
    current.pause()
    current.currentTime = Math.min(current.duration, Math.max(0, current.currentTime + delta))
  }
  const [shown, setShown] = useState(false)
  const [url, setUrl] = useState('')
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (!shown) return
    let active = true
    let src = ''
    validateFile(file, kind)
      .then(() => {
        if (!active) return
        src = URL.createObjectURL(file)
        setUrl(src)
      })
      .catch(() => {
        if (active) setFailed(true)
      })
    return () => {
      active = false
      if (src) URL.revokeObjectURL(src)
    }
  }, [file, kind, shown])
  const close = () => {
    setPosition(0)
    setSpeed(1)
    setShown(false)
    setUrl('')
    setFailed(false)
  }
  return (
    <div className="playback">
      <button
        type="button"
        aria-expanded={shown}
        className="how"
        onClick={() => (shown ? close() : setShown(true))}
      >
        {shown ? 'Close player' : 'Review recording'}
      </button>
      {shown &&
        (failed ? (
          <p role="alert">This recording cannot be previewed. Try a supported format.</p>
        ) : (
          url &&
          (kind === 'Voice' ? (
            <audio
              ref={(el) => {
                player.current = el
              }}
              onTimeUpdate={(e) => setPosition(e.currentTarget.currentTime)}
              aria-label="Voice playback"
              controls
              preload="metadata"
              src={url}
              onError={() => setFailed(true)}
            />
          ) : (
            <video
              ref={(el) => {
                player.current = el
              }}
              onTimeUpdate={(e) => setPosition(e.currentTarget.currentTime)}
              aria-label="Video playback"
              controls
              playsInline
              preload="metadata"
              src={url}
              onError={() => setFailed(true)}
            />
          ))
        ))}
      {shown && url && !failed && (
        <div className="play-tools">
          <span>{position.toFixed(1)}s</span>
          <button className="secondary" onClick={() => step(-1)}>
            −1s
          </button>
          <button className="secondary" onClick={() => step(1)}>
            +1s
          </button>
          <select
            aria-label="Playback speed"
            value={speed}
            onChange={(e) => {
              const rate = Number(e.target.value)
              if (player.current) player.current.playbackRate = rate
              setSpeed(rate)
            }}
          >
            {[0.25, 0.5, 0.75, 1, 1.25, 1.5].map((s) => (
              <option value={s} key={s}>
                {s}×
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  )
}
function App() {
  const [theme, setTheme] = useState<Theme>(getTheme)
  const [page, setPage] = useState<Page>('Check')
  const [modal, setModal] = useState<Modal | null>(null)
  const [kind, setKind] = useState<Kind>('Message')
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [report, setReport] = useState<Report | null>(null)
  const [saved, setSaved] = useState(readHistory)
  const [selected, setSelected] = useState<Report | null>(null)
  const [sample, setSample] = useState(0)
  const [feedback, setFeedback] = useState('Risk too high')
  const input = useRef<HTMLTextAreaElement>(null)
  const generation = useRef(0)
  const focus = () => requestAnimationFrame(() => input.current?.focus())
  const current = [...modes, ...extraModes].find((m) => m.kind === kind)
  const [file, assignFile] = useState<File | null>(null)
  const [transcript, setTranscript] = useState('')
  const [review, setReview] = useState(false)
  const [fileId, setFileId] = useState(0)
  const [listening, setListening] = useState(false)
  const speechInput = useRef<HTMLTextAreaElement>(null)
  function setFile(next: File | null) {
    assignFile(next)
    setFileId((x) => x + 1)
    setReview(false)
    setTranscript('')
    setListening(false)
    setError('')
  }
  const [observed, setObserved] = useState('')
  const [expected, setExpected] = useState('')
  const [deep, setDeep] = useState(false)
  const [destinations, setDestinations] = useState<Destination[]>([])
  const [languageChecked, setLanguageChecked] = useState(false)
  const [notes, setNotes] = useState<string[]>([])
  const [progress, setProgress] = useState('')
  const [vaultReport, setVaultReport] = useState<Report | null>(null)
  const pending = useRef<AbortController | null>(null)
  const media = isMedia(kind)
  const canDeep = enhanced && kind !== 'Link'
  function changeKind(k: Kind) {
    if (kind === k) return
    generation.current++
    setFile(null)
    setKind(k)
    setObserved('')
    setExpected('')
    setError('')
    setDeep(false)
  }
  useEffect(() => {
    return setupShare((data) => {
      const shared = receiveShared(data)
      if (!shared) return
      reset()
      setPage('Check')
      changeKind(shared.kind)
      setFile(shared.file)
      setDraft(shared.text)
      if (shared.error) setError(shared.error)
    })
  }, [])
  const isSaved = saved.some((r) => r.date === report?.date)
  function reset() {
    pending.current?.abort()
    setFile(null)
    setNotes([])
    setDestinations([])
    setExpected('')
    setObserved('')
    setDeep(false)
    setProgress('')
    setVaultReport(null)
    generation.current++
    setDraft('')
    setReport(null)
    setError('')
    setBusy(false)
    setModal(null)
    setSelected(null)
  }
  useEffect(() => {
    const light = window.matchMedia('(prefers-color-scheme: light)')
    const sync = () => {
      document.documentElement.dataset.theme =
        theme === 'System' ? (light.matches ? 'Light' : 'Dark') : theme
    }
    sync()
    light.addEventListener('change', sync)
    try {
      if (theme !== 'Dark') localStorage.setItem('aegis.theme', theme)
      else localStorage.removeItem('aegis.theme')
    } catch {
      /* session-only */
    }
    return () => light.removeEventListener('change', sync)
  }, [theme])
  useEffect(() => {
    function leave() {
      if (input.current) input.current.value = ''
      reset()
    }
    function sync() {
      setSaved(readHistory())
      setSelected(null)
      setModal(null)
    }
    window.addEventListener('pagehide', leave)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener('pagehide', leave)
      window.removeEventListener('storage', sync)
    }
  }, [])
  function updateHistory(newSaved: Report[]) {
    try {
      const current = parseSummaries(localStorage.getItem('aegis.history') ?? '[]')
      if (JSON.stringify(current) !== JSON.stringify(saved)) {
        setSaved(current)
        setError('History changed in another tab. Review it before trying again.')
        return false
      }
      const normalized = parseSummaries(JSON.stringify(newSaved))
      if (normalized.length) localStorage.setItem('aegis.history', JSON.stringify(normalized))
      else localStorage.removeItem('aegis.history')
      setSaved(normalized)
      setError('')
      return true
    } catch {
      setError(
        'Could not read or update history. Existing data was left untouched. Check browser storage.',
      )
      return false
    }
  }
  function navigate(name: Page) {
    if (name === page) return
    reset()
    setPage(name)
    window.scrollTo(0, 0)
  }
  function useExample(i: number) {
    const example = examples[i]
    reset()
    setKind(example.kind)
    setDraft(example.text)
    focus()
  }
  async function paste() {
    const token = ++generation.current
    try {
      const text = await navigator.clipboard.readText()
      if (token !== generation.current) return
      if (!text) throw Error()
      setDraft(text)
      setError('')
    } catch {
      if (token === generation.current)
        setError('Paste manually with Ctrl + V, ⌘ + V, or touch and hold in the box.')
    }
    focus()
  }
  async function readSpeech() {
    if (busy || !file || (kind !== 'Voice' && kind !== 'Video')) return
    const token = ++generation.current
    const controller = new AbortController()
    pending.current = controller
    setBusy(true)
    setListening(true)
    setError('')
    setProgress('Reading the audio track…')
    try {
      const words = await transcribe(file, kind, controller.signal, (progress) => {
        if (token === generation.current) setProgress(progress)
      })
      if (token !== generation.current) return
      setTranscript(words)
      setReview(true)
      requestAnimationFrame(() => speechInput.current?.focus())
    } catch (e) {
      if (token === generation.current && !controller.signal.aborted)
        setError(e instanceof Error ? e.message : 'Could not transcribe this recording.')
    } finally {
      if (token === generation.current) {
        setBusy(false)
        setListening(false)
        setProgress('')
      }
    }
  }
  async function run() {
    if (busy) return
    const token = ++generation.current
    setBusy(true)
    setError('')
    try {
      const controller = new AbortController()
      if (draft.length + transcript.length + (transcript && draft ? 1 : 0) > limit)
        throw Error('Shorten the combined context and transcript to 10,000 characters or fewer.')
      pending.current = controller
      const signal = controller.signal
      let body = [draft, transcript].filter(Boolean).join('\n')
      const findings: string[] = []
      let model = false
      if (isMedia(kind)) {
        if (!file) throw Error('Choose a file to check.')
        setProgress('Inspecting media…')
        const content = await inspectMedia(kind, file, deep, signal, (s) => {
          if (!signal.aborted) setProgress(s)
        })
        findings.push(...content.notes)
        if (transcript.trim())
          findings.push(
            'Your reviewed English transcript was included in the language check. Speech recognition may miss words or names.',
          )
        if ((body + content.text).length >= limit)
          findings.push('Text exceeded the limit. Only the first 10,000 characters were checked.')
        body = (body + '\n' + content.text).slice(0, limit)
        findings.push(
          'Media origin is uncertain. A generated or edited file alone does not establish fraud.',
        )
      } else if (deep && body.trim() && body.length <= limit) {
        setProgress('Checking language…')
        try {
          model = (await predict('text', [body], signal)) >= 0.94
          findings.push(
            'English phishing model · ' +
              (model ? 'Potential phishing pattern.' : 'No strong match. The model may miss scams.') +
              ' Up to 510 tokens checked.',
          )
        } catch {
          findings.push('Phishing model unavailable. Rule checks only.')
        }
      }
      signal.throwIfAborted()
      let domains: Destination[] = []
      const result = await analyze(kind, body, undefined, {
        expected,
        sender: observed,
        model,
        onReview: (items) => {
          domains = items
        },
      })
      if (kind === 'Email') findings.push(...inspectHeaders(body).notes)
      if (expected && (observed || kind === 'Email' || kind === 'Link'))
        findings.push(
          result.reasons.includes('mismatch')
            ? 'The compared domains differ. Use the organization’s independently confirmed app or website.'
            : kind === 'Link'
              ? 'The submitted address matches the reference domain. This cannot verify redirects or the page contents.'
              : 'The registered domains match. The sender’s identity is still unverified.',
        )
      if (token === generation.current) {
        setLanguageChecked(Boolean(body.trim()))
        setNotes(findings)
        setFile(null)
        setExpected('')
        setObserved('')
        setDeep(false)
        setProgress('')
      }
      if (token !== generation.current) return
      setDestinations(domains)
      setReport(result)
      setDraft('')
      window.scrollTo(0, 0)
    } catch (e) {
      if (token === generation.current) {
        setError(e instanceof Error ? e.message : 'This input could not be checked.')
        focus()
      }
    } finally {
      if (token === generation.current) {
        setBusy(false)
        setProgress('')
      }
    }
  }
  const summaries = {
    saved,
    open: (r: Report) => {
      setSelected(r)
      setModal('Check details')
    },
    remove: (r: Report) => updateHistory(saved.filter((item) => item.date !== r.date)),
  }
  const errorLine = error && (
    <p className="error" role="alert">
      {error}
    </p>
  )
  return (
    <>
      <header>
        <div className="top">
          <button className="brand" onClick={() => navigate('Check')}>
            <img src="/aegis.svg" alt="" />
            Aegis
          </button>
          <nav aria-label="Main">
            {pages.map(({ name, icon: Icon }) => (
              <button
                key={name}
                aria-current={page === name ? 'page' : undefined}
                onClick={() => navigate(name)}
              >
                <Icon size={18} />
                {name}
              </button>
            ))}
          </nav>
          <div className="tools">
            {accountsEnabled && (
              <button
                className="icon-btn account-entry"
                aria-current={page === 'Account' ? 'page' : undefined}
                aria-label="Account and family"
                title="Account and family"
                onClick={() => navigate('Account')}
              >
                <CircleUserRound size={21} />
              </button>
            )}
            <button
              className="icon-btn"
              aria-label="Appearance"
              title="Appearance"
              onClick={() => setModal('Appearance')}
            >
              {theme === 'Light' ? <Moon size={20} /> : <Sun size={20} />}
            </button>
            <button className="emergency" onClick={() => setModal('Emergency help')}>
              <LifeBuoy size={18} />
              Emergency<span> help</span>
            </button>
          </div>
        </div>
      </header>
      <main>
        {page === 'Check' && !report && (
          <>
            <section className="hero">
              <HeroShield />
              <div className="intro">
                <h1>
                  Your digital world,
                  <br />
                  <span>protected.</span>
                </h1>
                <p>Intelligent protection against digital deception.</p>
              </div>
            </section>
            <Coverage open={() => setModal('Protection status')} privacy={() => setModal('Privacy')} />
            <section className="panel checker" aria-label="Scam checker">
              <div className="check-heading">
                <h2>Check something suspicious</h2>
                <button
                  className="how"
                  aria-label="How it works"
                  onClick={() => setModal('How it works')}
                >
                  <CircleHelp size={17} />
                  <span>How it works</span>
                </button>
              </div>
              <div className="tabs">
                <div role="group" aria-label="Input type">
                  {[...modes, ...extraModes].map(({ kind: k, icon: Icon }) => (
                    <button
                      key={k}
                      aria-pressed={kind === k}
                      disabled={busy}
                      onClick={() => {
                        changeKind(k)
                      }}
                    >
                      <Icon size={19} />
                      {k === 'Interaction' ? 'Identity' : k}
                    </button>
                  ))}
                </div>
              </div>
              {isMedia(kind) && (
                <div className="media">
                  <label
                    className="upload"
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault()
                      if (!busy) setFile(e.dataTransfer.files[0] || null)
                    }}
                  >
                    <input
                      type="file"
                      aria-label="Choose media"
                      disabled={busy}
                      accept={formats[kind]}
                      onChange={(e) => {
                        setFile(e.target.files?.[0] || null)
                        e.target.value = ''
                        setError('')
                      }}
                    />
                    <CloudOff size={24} />
                    <strong>
                      {file
                        ? file.name
                        : 'Choose ' +
                          (kind === 'Voice'
                            ? 'a voice recording'
                            : kind === 'Image'
                              ? 'an image'
                              : 'a video') +
                          ' or drop it here'}
                    </strong>
                    <small>
                      {file
                        ? (file.size / 1048576).toFixed(2) + ' MB · Choose another file'
                        : kind === 'Image'
                          ? 'JPEG, PNG or WebP · Up to 12 MB'
                          : (kind === 'Voice' ? 'WAV, MP3, M4A, OGG or WebM' : 'MP4 or WebM') +
                            ' · Up to 40 MB and 5 minutes'}
                    </small>
                  </label>
                  {file && (
                    <div className="media-actions">
                      {kind !== 'Image' && <Playback key={fileId} file={file} kind={kind} />}
                      <button disabled={busy} className="how remove-clip" onClick={() => setFile(null)}>
                        <X size={14} />
                        Remove file
                      </button>
                    </div>
                  )}
                  <p className="fine">
                    {kind === 'Image'
                      ? 'Checks for QR codes and available camera metadata.'
                      : kind === 'Voice'
                        ? 'Checks audio quality. Include spoken requests for scam language checks.'
                        : 'Samples three frames for QR codes. Include spoken requests below.'}{' '}
                    {canDeep
                      ? 'Enable deeper analysis below for experimental generation signals.'
                      : 'Open the local web server version for OCR and experimental models.'}
                  </p>
                  {canDeep && file && kind !== 'Image' && (
                    <section className="speech-box">
                      <div className="speech-heading">
                        <Mic size={18} />
                        <strong>English transcript</strong>
                        <span>On device</span>
                      </div>
                      {review ? (
                        <>
                          <p>
                            Review and correct the words before running the check. Remove any private
                            details.
                          </p>
                          <textarea
                            ref={speechInput}
                            aria-label="Review transcript"
                            spellCheck={false}
                            autoCorrect="off"
                            autoComplete="off"
                            autoCapitalize="off"
                            value={transcript}
                            readOnly={busy}
                            onChange={(e) => {
                              setTranscript(e.target.value)
                              setError('')
                            }}
                          />
                          <div className="spread">
                            <button
                              type="button"
                              disabled={busy}
                              className="how"
                              onClick={() => {
                                setTranscript('')
                                setReview(false)
                              }}
                            >
                              <X size={14} />
                              Discard transcript
                            </button>
                            <span>{transcript.length.toLocaleString()} characters</span>
                          </div>
                        </>
                      ) : (
                        <>
                          <p>
                            Turn speech into editable text locally. The model uses about 91 MB plus the
                            shared runtime. Accents and noise can affect accuracy.
                          </p>
                          {!listening && (
                            <button
                              type="button"
                              className="secondary"
                              disabled={busy}
                              onClick={readSpeech}
                            >
                              <Mic size={16} />
                              Transcribe English
                            </button>
                          )}
                          {listening && (
                            <div className="spread progress" role="status">
                              {progress}
                              <button className="secondary" onClick={() => pending.current?.abort()}>
                                Cancel transcription
                              </button>
                            </div>
                          )}
                        </>
                      )}
                    </section>
                  )}
                </div>
              )}
              {(kind === 'Email' || kind === 'Link' || kind === 'Interaction') && (
                <details key={kind} className="directory" open={kind === 'Interaction'}>
                  <summary>
                    <Landmark size={16} />{' '}
                    {kind === 'Interaction'
                      ? 'Compare an organization'
                      : 'Compare with an official website'}{' '}
                    <small>Optional</small>
                  </summary>
                  <label>
                    Reference directory
                    <select
                      value={directory.some((d) => d[1] === expected) ? expected : ''}
                      disabled={busy}
                      onChange={(e) => setExpected(e.target.value)}
                    >
                      <option value="">Enter your own domain</option>
                      {directory.map(([name, host]) => (
                        <option key={host} value={host}>
                          {name} · {host}
                        </option>
                      ))}
                    </select>
                  </label>
                  <p>
                    These are selected website domains. Organizations may use other domains for mail and
                    partners. A match cannot verify a person.
                  </p>
                  {kind === 'Link' && (
                    <label>
                      Known official domain
                      <input
                        value={expected}
                        maxLength={255}
                        placeholder="example.org"
                        autoComplete="off"
                        spellCheck={false}
                        disabled={busy}
                        onChange={(e) => setExpected(e.target.value)}
                      />
                    </label>
                  )}
                </details>
              )}
              {kind==='Link'&&<Certificate address={draft}/>}
              {(kind === 'Interaction' || kind === 'Email') && (
                <div className="identity">
                  <p>
                    {kind === 'Email'
                      ? 'Optional business check. Compare the From header with an independently known domain. Enter a sender if the email has no From header.'
                      : 'Compare a sender with a known domain or check a conversation for pressure and impersonation.'}
                  </p>
                  <div className="pair">
                    <label>
                      Sender or site
                      <input
                        type="text"
                        autoComplete="off"
                        spellCheck={false}
                        disabled={busy}
                        placeholder="contact@example.org"
                        maxLength={300}
                        value={observed}
                        onChange={(e) => setObserved(e.target.value)}
                      />
                    </label>
                    <label>
                      Known official domain
                      <input
                        type="text"
                        autoComplete="off"
                        disabled={busy}
                        spellCheck={false}
                        placeholder="example.org"
                        maxLength={255}
                        value={expected}
                        onChange={(e) => setExpected(e.target.value)}
                      />
                    </label>
                  </div>
                </div>
              )}
              <div className={'editor ' + (media || kind === 'Interaction' ? 'compact' : '')}>
                <textarea
                  aria-label={kind + ' to check'}
                  placeholder={media ? 'Optional context, caption or transcript…' : current?.placeholder}
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck="false"
                  value={draft}
                  ref={input}
                  readOnly={busy}
                  onChange={(e) => {
                    generation.current++
                    setDraft(e.target.value)
                    setError('')
                  }}
                  onKeyDown={(e) => {
                    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !busy) void run()
                  }}
                />
                <div className="spread">
                  {draft ? (
                    <button
                      className="paste"
                      disabled={busy}
                      onClick={() => {
                        if (media) {
                          setDraft('')
                          setError('')
                        } else reset()
                        focus()
                      }}
                    >
                      <X size={15} />
                      Clear
                    </button>
                  ) : (
                    <button className="paste" disabled={busy} onClick={paste}>
                      <Clipboard size={15} />
                      Paste
                    </button>
                  )}
                  <span className={draft.length > limit ? 'error' : ''}>
                    {draft.length.toLocaleString('en-US')} / 10,000
                  </span>
                </div>
              </div>
              {canDeep && (
                <label className="deep">
                  <input
                    type="checkbox"
                    checked={deep}
                    disabled={busy}
                    onChange={(e) => setDeep(e.target.checked)}
                  />
                  <span>
                    {media ? 'Deeper media analysis' : 'Local phishing model'}
                    <small>
                      {media
                        ? 'Experimental · Models and Content Credentials use up to 250 MB'
                        : 'Experimental · About 80 MB of model files'}{' '}
                      from this site. Content stays here.
                    </small>
                  </span>
                </label>
              )}
              {busy && !listening && (
                <div className="spread progress" role="status">
                  {progress || 'Checking…'}
                  <button className="secondary" onClick={() => reset()}>
                    Cancel
                  </button>
                </div>
              )}
              {errorLine}
              <div className="actions spread">
                <button className="private" onClick={() => setModal('Privacy')}>
                  <LockKeyhole size={16} />
                  Private by default. Nothing is uploaded.
                  <Info size={15} />
                </button>
                <button className="primary" disabled={busy} onClick={run}>
                  <ScanLine size={21} />
                  {busy ? (listening ? 'Transcribing…' : 'Checking…') : 'Run check'}
                </button>
              </div>
            </section>
            <RecentChecks {...summaries} />
            <section className="examples">
              <h2>Try an example</h2>
              <div>
                {examples.map(({ title, kind: k, icon: Icon }, i) => (
                  <button
                    key={title}
                    onClick={() => {
                      if (!draft.trim() && !file && !observed && !expected) useExample(i)
                      else {
                        setSample(i)
                        setModal('Replace your draft?')
                      }
                    }}
                  >
                    <span className={'tile t' + i}>
                      <Icon size={22} />
                    </span>
                    <span>
                      {title}
                      <small>{k}</small>
                    </span>
                    <ArrowUpRight size={18} />
                  </button>
                ))}
              </div>
            </section>
          </>
        )}
        {page === 'Check' && report && (
          <section className="subpage">
            <div className="spread">
              <h1>{report.kind} check</h1>
              <button
                className="secondary"
                onClick={() => {
                  reset()
                  focus()
                }}
              >
                <RotateCcw size={16} />
                New check
              </button>
            </div>
            <div className="panel results" role="status">
              <Details report={report} domains={destinations} />
              <Evidence report={report} languageChecked={languageChecked} />
              {notes.length > 0 && (
                <>
                  <h3>Additional findings</h3>
                  <ul>
                    {notes.map((n, i) => (
                      <li key={i}>{n}</li>
                    ))}
                  </ul>
                  <p className="fine">These details disappear when you leave this result.</p>
                </>
              )}
              <button
                className="how saveVault"
                onClick={() => {
                  navigate('History')
                  setVaultReport(report)
                }}
              >
                <LockKeyhole size={15} />
                Add to private trust profile
              </button>
              <div className="resultActions">
                <button
                  className="secondary"
                  onClick={() =>
                    updateHistory(
                      isSaved ? saved.filter((r) => r.date !== report.date) : [report, ...saved],
                    )
                  }
                >
                  {isSaved ? <Check size={17} /> : <Bookmark size={17} />}
                  {isSaved ? 'Saved · Remove' : 'Save summary'}
                </button>
                <button className="how" onClick={() => setModal('Flag an incorrect result')}>
                  <Flag size={15} />
                  Flag result
                </button>
                <button className="how" onClick={() => setModal('Share safety advice')}>
                  <Users size={16} />
                  Family advice
                </button>
                <button className="how urgent" onClick={() => setModal('Emergency help')}>
                  Already acted?
                  <ChevronRight size={16} />
                </button>
              </div>
              {errorLine}
              <p className="fine">
                Input cleared.{' '}
                {isSaved
                  ? 'Only the summary is saved in this browser.'
                  : 'Saving keeps just the time, check type and findings in this browser.'}
              </p>
            </div>
          </section>
        )}
        {page === 'Account' && accountsEnabled && (
          <Account saved={saved} save={updateHistory} parse={parseSummaries} />
        )}
        {page === 'Guard' && <Guard account={accountsEnabled ? () => navigate('Account') : undefined} />}
        {page === 'History' && (
          <section className="subpage">
            <h1>History</h1>
            {accountsEnabled && (
              <button className="how sync-shortcut" onClick={() => navigate('Account')}>
                <LockKeyhole size={16} />
                Sync encrypted history
              </button>
            )}
            <Vault report={vaultReport} done={() => setVaultReport(null)} />
            <p>
              Summaries stay in this browser. Export a copy before clearing browser data or switching
              devices. History files are unencrypted and exclude your original submissions.
            </p>
            <div className="panel results">
              {!saved.length ? (
                <div className="empty">
                  <History size={36} />
                  <h2>No saved checks</h2>
                  <p>Use Save summary after a check to keep its findings here.</p>
                  <button className="primary" onClick={() => navigate('Check')}>
                    <ScanLine size={19} />
                    Start a check
                  </button>
                </div>
              ) : (
                <>
                  <SummaryList {...summaries} />
                  <div className="resultActions">
                    <button className="secondary" onClick={() => download(saved, 'history')}>
                      <Download size={15} />
                      Export history
                    </button>
                    <button className="how urgent" onClick={() => setModal('Delete history?')}>
                      Delete all
                    </button>
                  </div>
                </>
              )}
              <HistoryRestore saved={saved} save={updateHistory} />
              {errorLine}
            </div>
          </section>
        )}
        {page === 'Safety guide' && (
          <section className="subpage">
            <h1>Safety guide</h1>
            <Practice />
            <div className="panel results">
              <Guide />
              <button className="secondary" onClick={() => setModal('Emergency help')}>
                <LifeBuoy size={17} />
                Emergency help
              </button>
            </div>
          </section>
        )}
      </main>
      <footer>
        <div>
          <ShieldCheck size={16} />
          Aegis 0.7 <span>•</span> Personal digital safety
        </div>
        <button onClick={() => setModal('Privacy')}>Privacy</button>
        <button onClick={() => setModal('How it works')}>How it works</button>
      </footer>
      {modal && (
        <Dialog title={modal} close={() => setModal(null)}>
          {modal === 'Share safety advice' && report && (
            <>
              <p>
                Review the advice before sharing. It leaves out your submission, identity, date and risk
                level. The advice may suggest what happened.
              </p>
              <ol className="note">
                {nextSteps(report).map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ol>
              <TextActions
                label="advice"
                name="family-advice"
                text={nextSteps(report)
                  .map((step, i) => i + 1 + '. ' + step)
                  .join('\n\n')}
              />
            </>
          )}
          {modal === 'How it works' && <How />}
          {modal === 'Privacy' && <Privacy />}
          {modal === 'Protection status' && <CoverageDetails />}
          {modal === 'Emergency help' && <Guide emergency report={report ?? undefined} />}
          {modal === 'Check details' && selected && (
            <div className="details">
              <Details report={selected} />
            </div>
          )}
          {modal === 'Appearance' && (
            <div className="choices">
              {themes.map((t, i) => {
                const Icon = [Moon, Sun, Monitor][i]
                return (
                  <button
                    key={t}
                    className="secondary"
                    aria-pressed={theme === t}
                    onClick={() => {
                      setTheme(t)
                      setModal(null)
                    }}
                  >
                    <Icon size={18} />
                    {t}
                  </button>
                )
              })}
            </div>
          )}
          {modal === 'Delete history?' && (
            <>
              <p>This removes all saved summaries from this browser. Exported files will remain.</p>
              <div className="choices">
                <button className="secondary" onClick={() => setModal(null)}>
                  Cancel
                </button>
                <button
                  className="secondary urgent"
                  onClick={() => {
                    updateHistory([])
                    setModal(null)
                  }}
                >
                  Delete history
                </button>
              </div>
            </>
          )}
          {modal === 'Replace your draft?' && (
            <>
              <p>Loading this example will clear the current text.</p>
              <div className="choices">
                <button className="secondary" onClick={() => setModal(null)}>
                  Cancel
                </button>
                <button className="secondary" onClick={() => useExample(sample)}>
                  Load example
                </button>
              </div>
            </>
          )}
          {modal === 'Flag an incorrect result' && report && (
            <>
              <p>
                What seems wrong? Download a feedback file for review. It contains only your choice, the
                check type, risk level and rule names. Nothing is sent automatically.
              </p>
              <select
                aria-label="Feedback"
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
              >
                <option>Risk too high</option>
                <option>Risk too low</option>
                <option>Explanation unclear</option>
              </select>
              <button
                className="secondary"
                onClick={() => {
                  download({ feedback, kind, level: report.level, rules: report.reasons }, 'feedback')
                  setModal(null)
                }}
              >
                <Download size={16} />
                Download feedback
              </button>
            </>
          )}
        </Dialog>
      )}
    </>
  )
}
void initializeLists().finally(() => createRoot(document.getElementById('root')!).render(<App />))
