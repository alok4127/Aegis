import { android, saveDocument } from './deviceFiles.ts'
import './navigationMotion'
import { PageSource } from './PageSource.tsx'
import { Certificate } from './Certificate.tsx'
import { version } from '../package.json'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import {
  CircleUserRound,
  BookOpen,
  Check,
  Clipboard,
  Download,
  Upload,
  History,
  Info,
  Landmark,
  LifeBuoy,
  Link2,
  LockKeyhole,
  Mail,
  MessageSquare,
  Moon,
  Menu,
  RotateCcw,
  ScanLine,
  Sun,
  X,
  Bookmark,
  Flag,
  Monitor,
} from 'lucide-react'
import './style.css'
import './extra.css'
import './dashboard.css'
import { Coverage, CoverageDetails } from './Coverage.tsx'
import { ChevronLeft, Shield, Users, Image, Mic, Video, FileUp } from 'lucide-react'
import { recordingUrl, validateFile, transcribe, enhanced, formats, isMedia, inspectMedia, predict } from './media.ts'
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
import { Details } from './Results.tsx'
import { directory, inspectHeaders } from './identity.ts'
import { How, Privacy, Guide, TextActions } from './Guides.tsx'

const modes = [
  { kind: 'Message', icon: MessageSquare, placeholder: 'Paste or type a message here…' },
  {
    kind: 'Email',
    icon: Mail,
    placeholder: 'Paste the email with its From and Reply-To lines, if available…',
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
    prompt: 'A bank asks for your OTP',
    title: 'Bank alert',
    clues: [['Time pressure', 'within 2 hours', 'A short deadline gives you less time to check the sender.'],
            ['Secret code', 'enter your OTP', 'Never share a one-time code in response to a message.']],
    text: 'URGENT: Your bank account will be suspended within 2 hours. Update your KYC immediately at https://secure-bank-login.example/verify and enter your OTP.',
  },
  {
    kind: 'Email',
    prompt: 'A courier asks for ₹25',
    title: 'Delivery notice',
    clues: [['Reply address', 'agent@billing.example', 'The reply address uses a different domain from the sender.'],
            ['Payment request', '₹25', 'Check the charge in the courier’s official app before paying.']],
    text: 'From: Parcel Service <support@delivery.example>\nReply-To: agent@billing.example\nSubject: Parcel on hold\n\nWe could not deliver your parcel. Pay a small delivery fee of ₹25 within 24 hours to confirm your address: https://parcel-fees.example/',
  },
  {
    kind: 'Link',
    prompt: 'A retailer’s name looks different',
    title: 'Prize giveaway',
    clues: [['Lookalike name', 'amaz0n', 'A zero replaces the letter o in the domain.'],
            ['Prize claim', 'claim-prize', 'An unexpected reward is a reason to verify the sender independently.']],
    text: 'http://amaz0n-rewards.example/claim-prize',
  },
] as const
type Modal =
  | 'Navigation'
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
  saveDocument('aegis-' + name + '.json', JSON.stringify(data, null, 2))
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
            {additions.length} new, {pending.length - additions.length} already saved. Existing checks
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
      className={title === 'Navigation' ? 'navigation-sheet' : undefined}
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
const themes = ['Dark', 'Light', 'System'] as const
type Theme = (typeof themes)[number]
function getTheme(): Theme {
  try {
    return themes.find((t) => t === localStorage.getItem('aegis.theme')) || 'System'
  } catch {
    return 'System'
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
        src = recordingUrl(file)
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
          url.startsWith('blob:') &&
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
                {s}Ã—
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  )
}
function LocalPreview({file}: {file: File}) {
  const [open,setOpen] = useState(false)
  const [failed,setFailed] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (!open) return
    let active = true
    async function draw() {
      await validateFile(file, 'Image')
      if (!active) return
      const image = await createImageBitmap(file)
      try {
        if (!active || !canvas.current) return
        const node = canvas.current
        const scale = Math.min(1, 680 / image.width, 440 / image.height)
        node.width = Math.max(1, Math.round(image.width * scale))
        node.height = Math.max(1, Math.round(image.height * scale))
        const context = node.getContext('2d')
        if (!context) throw Error()
        context.drawImage(image, 0, 0, node.width, node.height)
      } finally { image.close() }
    }
    draw().catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  }, [open,file])
  return <div className="image-review">
    <button type="button" className="how" aria-expanded={open}
      onClick={() => {setFailed(false);setOpen(!open)}}>
      {open ? 'Hide preview' : 'Preview image'}
    </button>
    {open && (failed ? <p role="status">Preview unavailable. Choose a supported image.</p>
      : <canvas ref={canvas} role="img" aria-label="Local preview of the selected image" />)}
  </div>
}

function App() {
  const [compact, setCompact] = useState(() => {
    try { return localStorage.getItem('aegis.compact') === '1' } catch { return false }
  })
  function toggleSidebar() {
    try { localStorage.setItem('aegis.compact', compact ? '0' : '1') } catch { /* In-memory fallback. */ }
    setCompact(!compact)
  }
  const sidebarLabel = compact ? 'Expand sidebar' : 'Collapse sidebar'
  const [theme, setTheme] = useState<Theme>(getTheme)
  const [page, setPage] = useState<Page>('Check')
  const previousPage = useRef(page)
  useEffect(() => {
    document.title = page === 'Check' ? 'Aegis • Personal scam checker' : page + ' | Aegis'
    if (previousPage.current === page) return
    previousPage.current = page
    const frame = requestAnimationFrame(() => {
      if (document.querySelector('dialog[open]')) return
      const target = document.querySelector<HTMLElement>('main h1')
      if (target) {
        target.tabIndex = -1
        target.focus({ preventScroll: true })
      }
    })
    return () => cancelAnimationFrame(frame)
  }, [page])
  const [modal, setModal] = useState<Modal | null>(null)
  const [kind, setKind] = useState<Kind>('Message')
  const [draft, setDraft] = useState('')
  const [pageSource, setPageSource] = useState('')
  const exercise = examples.find(item => item.text === draft && item.kind === kind)
  const [readingSample, readSample] = useState(false)
  const reader = useRef<HTMLDivElement>(null)
  const [clue, setClue] = useState<string>('')
  const clueIndex = exercise ? Math.max(0,exercise.clues.findIndex(([,part])=>part===clue)) : 0
  const practice = exercise?.clues[clueIndex]
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [report, setReport] = useState<Report | null>(null)
  const [saved, setSaved] = useState(readHistory)
  const [selected, setSelected] = useState<Report | null>(null)
  const [sample, setSample] = useState(0)
  const [feedback, setFeedback] = useState('Risk too high')
  const input = useRef<HTMLTextAreaElement>(null)
  const generation = useRef(0)
  const heading=useRef<HTMLHeadingElement>(null)
  const [dragging,setDragging]=useState(false)
  const [validating,setValidating]=useState(false)
  const requestFile=useRef(0)
  const focus = () => requestAnimationFrame(() => input.current?.focus())
  const current = [...modes, ...extraModes].find((m) => m.kind === kind)
  const [file, assignFile] = useState<File | null>(null)
  const [transcript, setTranscript] = useState('')
  const [review, setReview] = useState(false)
  const [fileId, setFileId] = useState(0)
  const [listening, setListening] = useState(false)
  const speechInput = useRef<HTMLTextAreaElement>(null)
  function setFile(next: File | null) {
    setPageSource('')
    requestFile.current++
    setValidating(false)
    assignFile(next)
    setFileId((x) => x + 1)
    setReview(false)
    setTranscript('')
    setListening(false)
    setError('')
  }
  async function chooseFile(files: FileList|null) {
    if (!isMedia(kind)||busy||!files?.length) return
    const candidate=files[0]
    setFile(null)
    const id=requestFile.current
    setValidating(true)
    try {
      if(files.length!==1)throw Error('Choose one file at a time.')
      await validateFile(candidate,kind)
      if(requestFile.current===id)setFile(candidate)
    }catch(e){
      if(requestFile.current===id)setError(e instanceof Error && !(e instanceof DOMException) ? e.message : 'Could not read this file. Choose a local copy.')
    }finally{
      if(requestFile.current===id)setValidating(false)
    }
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
      setKind(shared.kind)
      setFile(shared.file)
      setDraft(shared.text)
      window.scrollTo(0, 0)
      if (shared.error) setError(shared.error)
    })
  }, [])
  const isSaved = saved.some((r) => r.date === report?.date)
  function reset() {
    readSample(false)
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
  useEffect(() => {
    if (!android) return
    function onBack(event: Event) {
      if (modal) {
        document.querySelector('dialog[open]')?.dispatchEvent(new Event('cancel', { cancelable: true }))
      } else if (busy) {
        cancelCheck()
      } else if (page !== 'Check') {
        navigate('Check')
      } else if (report) {
        reset()
        window.scrollTo(0, 0)
      } else return
      event.preventDefault()
    }
    window.addEventListener('aegis-back', onBack)
    return () => window.removeEventListener('aegis-back', onBack)
  }, [modal, busy, page, report])
  function useExample(i: number) {
    const example = examples[i]
    reset()
    setKind(example.kind)
    setClue(example.clues[0][1])
    setDraft(example.text)
    readSample(true)
    requestAnimationFrame(() => reader.current?.focus())
  }
  async function paste() {
    const token = ++generation.current
    try {
      const text = await navigator.clipboard.readText()
      if (token !== generation.current) return
      if (!text) throw Error()
      if(text.length>limit)throw Error('too long')
      setPageSource('')
      setDraft(text)
      setError('')
    } catch (e) {
      if (token === generation.current)
        setError(e instanceof Error && e.message==='too long'?'Paste up to 10,000 characters at a time.':'Paste manually with Ctrl + V, ⌘ + V, or touch and hold in the box.')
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
  function cancelCheck(){
    generation.current++
    pending.current?.abort()
    setBusy(false)
    setListening(false)
    setProgress('')
    setError('')
    focus()
  }
  async function run() {
    if (busy || validating) return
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
            'English phishing model, ' +
              (model ? 'Potential phishing pattern.' : 'No strong match. The model may miss scams.') +
              ' Up to 510 tokens checked.',
          )
        } catch {
          findings.push('Phishing model unavailable. Rule checks only.')
        }
      }
      signal.throwIfAborted()
      let domains: Destination[] = []
      setProgress('Checking for warning signs…')
      const result = await analyze(kind, body, undefined, {
        expected,
        sender: observed,
        pageSource: kind === 'Link' ? pageSource : undefined,
        onPage: (checked) => {
          if (kind !== 'Link' || !pageSource) return
          findings.push(checked
            ? 'Saved page content analysed locally with the supplied address. Scripts were not run. Confirm the source belongs to this address.'
            : 'Page analysis unavailable for this source or address. Only the link was checked.')
        },
        model,
        onReview: (items) => {
          domains = items
        },
      })
      if (kind === 'Email') findings.push(...inspectHeaders(body).notes)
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
      requestAnimationFrame(()=>heading.current?.focus({preventScroll:true}))
      setDraft('')
      window.scrollTo(0, 0)
    } catch (e) {
      if (token === generation.current) {
        setError(e instanceof Error && !(e instanceof DOMException || e instanceof TypeError) ? e.message : 'This check could not finish. Check the format or reload Aegis and try again.')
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
  const comparison = (
    <details
      key={kind}
      className={kind === 'Message' ? 'directory message-reference' : 'directory'}
      open={kind === 'Interaction'}
    >
      <summary>
        <Landmark size={16} />{' '}
        {kind === 'Interaction'
          ? 'Compare an organization'
          : kind === 'Message'
            ? 'Compare links with a website'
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
              {name} ({host})
            </option>
          ))}
        </select>
      </label>
      <p>
        Choose a website you know independently. Aegis compares the registered domain with each link and
        any sender address. An organization may use other domains for partners.
      </p>
      {(kind === 'Link' || kind === 'Message') && (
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
  )
  const navigation = (
    <nav aria-label="Main">
      {pages.map(({ name, icon: Icon }) => (
        <button
          key={name}
            title={name} aria-label={name}
            aria-current={page === name ? 'page' : undefined}
          onClick={() => { setModal(null); navigate(name) }}
        >
          <Icon size={18} />
          {name}
        </button>
      ))}
    </nav>
  )
  const errorLine = error && (
    <p className="error" role="alert">
      {error}
    </p>
  )
  return (
    <>
      <header data-compact={compact}>
        <div className="top">
          <button className="mobile-menu" aria-label="Open navigation" aria-haspopup="dialog"
            aria-expanded={modal === 'Navigation'} onClick={event => {
              event.currentTarget.focus({ preventScroll: true })
              setModal('Navigation')
            }}>
            <Menu size={22}/>
          </button>
          <button className="brand" onClick={() => navigate('Check')}>
            <img src="/aegis.svg" alt="" />
            Aegis
          </button>
          <button type="button" className="rail-toggle" aria-expanded={!compact} title={sidebarLabel}
            aria-label={sidebarLabel} onClick={toggleSidebar}>
            <ChevronLeft size={18} aria-hidden="true" />
          </button>
          {navigation}
          <div className="tools">
            {accountsEnabled && (
              <button
                className="icon-btn account-entry"
                aria-current={page === 'Account' ? 'page' : undefined}
                aria-label="Account and family"
                title="Account and family"
                onClick={() => navigate('Account')}
              >
                <CircleUserRound size={21} /><span>Account and family</span>
              </button>
            )}
            <button
              className="icon-btn"
              aria-label="Appearance"
              title="Appearance"
              onClick={() => setModal('Appearance')}
            >
              {theme === 'Light' ? <Moon size={20} /> : <Sun size={20} />}<span>Appearance</span>
            </button>
            <button className="emergency" title="Emergency help" aria-label="Emergency help" onClick={() => setModal('Emergency help')}>
              <LifeBuoy size={18} />
              Emergency<span> help</span>
            </button>
          </div>
        </div>
      </header>
      <main key={page}>
        {page === 'Check' && !report && (
          <>
            <section className="hero" onPointerMove={event=>{
              if(event.pointerType!=='mouse'||matchMedia('(prefers-reduced-motion: reduce)').matches)return
              const box=event.currentTarget.getBoundingClientRect()
              event.currentTarget.style.setProperty('--look',((event.clientX-box.left)/box.width-.5)*24+'px')
            }} onPointerLeave={event=>event.currentTarget.style.removeProperty('--look')}>
              <svg className="focus-eye" viewBox="0 0 240 86" fill="none" stroke="currentColor" aria-hidden="true">
                <path opacity=".4" d="M0 43H61M179 43H240M63 24V10H77M163 10H177V24M177 62V76H163M77 76H63V62"/>
                <g key={kind}>
                  <path className="eye-line" strokeWidth="2" pathLength="1" d="M66 43Q120 -14 174 43Q120 100 66 43Z"/>
                  <g className="look">
                    <circle cx="120" cy="43" r="21" strokeDasharray="1 3" strokeWidth="3"/>
                    <circle cx="120" cy="43" r="15"/>
                    <path fill="currentColor" d="M120 33a10 10 0 1 0 10 10 10 10 0 0 1-10-10Z"/>
                  </g>
                  <path className="shutter" d="M82 15V71" strokeWidth="2"/>
                </g>
              </svg>
              <div className="intro">
                <h1>Check for scams</h1>
                <p>{enhanced ? 'Choose what you received. Aegis checks it on this device.' : 'Standalone checker · Basic checks run here. Text extraction from images and optional neural models require the full app.'}</p>
              </div>
            </section>
            <section className="example-shortcuts" aria-label="Sample checks">
              <h2>Try an example</h2>
              <div>
                {examples.map(({ title }, i) => (
                  <button
                    key={title} disabled={busy} data-loaded={exercise?.title===title}
                    onClick={() => {
                      if (!draft.trim() && !pageSource && !file && !observed && !expected) useExample(i)
                      else {
                        setSample(i)
                        setModal('Replace your draft?')
                      }
                    }}
                  >
                    <span>{title}</span>
                  </button>
                ))}
              </div>
            </section>
            <section className="panel checker" aria-label="Scam checker">
              <div className="tabs">
                <div role="group" aria-label="Input type">
                  {[...modes, ...extraModes].map(({ kind: k, icon: Icon }) => (
                    <button
                      key={k}
                      className={extraModes.some(item => item.kind === k) ? 'alternate-check' : undefined}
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
              <div className="check-heading">
                <h2 id="input-heading">{kind==='Message'?'Message text':kind==='Email'?'Email details':kind==='Link'?'Website address':kind==='Interaction'?'Sender or conversation':kind==='Voice'?'Voice recording':kind+' file'}</h2>
                <button type="button" className="how" aria-label="How it works" onClick={()=>setModal('How it works')}><Info size={16}/>How it works</button>
              </div>
              {isMedia(kind) && (
                <div className="media">
                  <label
                    className={'upload'+(dragging?' dragging':'')}
                    onDragEnter={()=>setDragging(true)}
                    onDragLeave={()=>setDragging(false)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault()
                      setDragging(false);void chooseFile(e.dataTransfer.files)
                    }}
                  >
                    <input
                      type="file"
                      aria-label="Choose media"
                      disabled={busy}
                      accept={formats[kind]}
                      onChange={(e) => {
                        void chooseFile(e.target.files)
                        e.target.value = ''
                      }}
                    />
                    <FileUp size={24} />
                    <strong>
                      {validating?'Checking file format…':file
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
                        ? (file.size < 10486 ? Math.ceil(file.size / 1024) + ' KB' : (file.size / 1048576).toFixed(2) + ' MB') + '. Choose another file'
                        : kind === 'Image'
                          ? 'JPEG, PNG or WebP. Up to 12 MB'
                          : (kind === 'Voice' ? 'WAV, MP3, M4A, OGG or WebM' : 'MP4 or WebM') +
                            '. Up to 40 MB and 5 minutes'}
                    </small>
                  </label>
                  {file && kind === 'Image' && <LocalPreview key={fileId} file={file} />}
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
                              <button className="secondary" onClick={cancelCheck}>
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
              {(kind === 'Link' || kind === 'Email' || kind === 'Interaction') && comparison}
              {(kind === 'Interaction' || kind === 'Email') && (
                <div className="identity">
                  <p>
                    {kind === 'Email'
                      ? 'Optional business check. Compare links and sender addresses with a known website. If the From header is missing, you can enter the sender yourself.'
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
              <div hidden={!!exercise && readingSample} className={'editor ' + (media || kind === 'Interaction' ? 'compact' : '')}>
                <span aria-hidden="true" className="read-sweep" key={kind+(exercise?.title??'')+clue}/>
                <textarea
                  aria-label={kind + ' to check'} aria-describedby="limit" aria-invalid={draft.length>limit}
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
                    setPageSource('')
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
                        // The editor stays mounted. A delayed focus can steal the next keystroke.
                        input.current?.focus()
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
                  <span id="limit" className={draft.length > limit ? 'error' : ''}>
                    {draft.length.toLocaleString('en-US')} / 10,000
                  </span>
                </div>
              </div>
              {kind === 'Message' && (expected || /\S[.ã€‚]\S|https?:/i.test(draft)) && comparison}
              {exercise && readingSample && <div className="clues" aria-label="Practice clues" role="group" ref={reader} tabIndex={-1}>
                <strong>{exercise.title} · Example</strong>
                <button type="button" className="edit-example" onClick={() => {readSample(false); focus()}}>Edit example</button>
                <button type="button" onClick={() => {reset(); focus()}}>Clear</button>
        {typeof document !== 'undefined' && document.fullscreenEnabled && <button type="button" className="focus-object" onClick={event=>{
          const panel = event.currentTarget.closest<HTMLElement>('.clues')
          if (!panel) return
          const action = document.fullscreenElement === panel ? document.exitFullscreen() : panel.requestFullscreen()
          action.catch(()=>panel.scrollIntoView({block:'center',behavior:'instant'}))
        }}><span>Focus example</span><span>Exit focus</span></button>}
                {practice && <div className="clue-reader">
                  <div aria-live="polite" aria-atomic="true">
                    <div className="clue-step" key={practice[1]}>
                      <span>Clue {clueIndex+1} of {exercise.clues.length}, {practice[0]}</span>
                      <blockquote>{exercise.text.slice(0, exercise.text.indexOf(practice[1]))}<mark>{practice[1]}</mark>{exercise.text.slice(exercise.text.indexOf(practice[1]) + practice[1].length)}</blockquote>
                      <p>{practice[2]}</p>
                    </div>
                  </div>
                  <div className="clue-nav">
                    <button type="button" disabled={clueIndex===0} onClick={()=>setClue(exercise.clues[clueIndex-1][1])}>← Previous clue</button>
                    <button type="button" onClick={()=>setClue(exercise.clues[(clueIndex+1)%exercise.clues.length][1])}>
                      {clueIndex===exercise.clues.length-1?'First clue':'Next clue'} →
                    </button>
                  </div>
                </div>}
                <div className="clue-options">
                  {exercise.clues.map(([label, fragment])=><button type="button" key={fragment}
                    aria-pressed={practice?.[1]===fragment} onClick={()=>setClue(fragment)}>{label}</button>)}
                </div>
              </div>}
              {kind === 'Link' && <PageSource key={'source-'+fileId} source={pageSource} busy={busy} onChange={setPageSource} />}
              {kind === 'Link' && <Certificate key={fileId} address={draft} />}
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
                      {android
                        ? media ? 'Experimental model included in this app' : 'Optional model included in this app'
                        : media ? 'This experimental check may download extra files from this app' : 'Optional download of about 80 MB on first use'}

                    </small>
                  </span>
                </label>
              )}
              {busy && !listening && (
                <div className="spread progress" role="status">
                  {progress || 'Checking…'}
                  <button className="secondary" onClick={cancelCheck}>
                    Cancel
                  </button>
                </div>
              )}
              {errorLine}
              <div className="actions spread">
                <button className="private" onClick={() => setModal('Privacy')}>
                  <LockKeyhole size={16} />
                  Checked on this device
                  <Info size={15} />
                </button>
                <button className="primary" disabled={busy || validating} onClick={run}>
                  {busy ? (listening ? 'Transcribing…' : 'Checking…') : 'Run check'}
                </button>
              </div>
            </section>
            <RecentChecks {...summaries} />
            <Coverage open={() => setModal('Protection status')} privacy={() => setModal('Privacy')} />
          </>
        )}
        {page === 'Check' && report && (
          <section className="subpage">
            <div className="spread">
              <h1 tabIndex={-1} ref={heading}>{report.kind==='Interaction'?'Identity':report.kind} check</h1>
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
              <Details report={report} domains={destinations} notes={notes} languageChecked={languageChecked} help={()=>setModal('Emergency help')}/>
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
                  {isSaved ? 'Remove saved summary' : 'Save summary'}
                </button>
                <button className="how" onClick={() => setModal('Flag an incorrect result')}>
                  <Flag size={15} />
                  Flag result
                </button>
                <button className="how" onClick={() => setModal('Share safety advice')}>
                  <Users size={16} />
                  Family advice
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
          <section className="subpage history-page">
            <h1>History</h1>
            {accountsEnabled && (
              <button className="how sync-shortcut" onClick={() => navigate('Account')}>
                <LockKeyhole size={16} />
                Sync encrypted history
              </button>
            )}
            <Vault report={vaultReport} done={() => setVaultReport(null)} />
            {saved.length > 0 && <p>
              Exports contain readable summaries without the original content. Removing a summary here
              leaves synced copies, private profiles and exports unchanged.
            </p>}
            <div className="panel results">
              {!saved.length ? (
                <div className="empty">
                  <h2>No saved checks</h2>
                  <p>Choose Save summary after a check to keep the findings here.</p>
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
          <section className="subpage guide-page">
            <h1>Safety guide</h1><p>Practice with a sample message or look up how to verify a request.</p>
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

          Aegis {version} <span>•</span> Local checker
        </div>
        <button onClick={() => setModal('Privacy')}>Privacy</button>
        <button onClick={() => setModal('How it works')}>How it works</button>
      </footer>
      {modal && (
        <Dialog title={modal} close={() => {
          setModal(null)
          if (modal === 'Navigation') {
            requestAnimationFrame(() => {
              document.querySelector<HTMLButtonElement>('.mobile-menu[aria-expanded="false"]')?.focus({ preventScroll: true })
            })
          }
        }}>
          {modal === 'Navigation' && navigation}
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
                      try {localStorage.setItem('aegis.theme',t)} catch { /* Use for this visit */ }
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
createRoot(document.getElementById('root')!).render(<App />)
void initializeLists()
