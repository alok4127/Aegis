import { useEffect, useState } from 'react'
import {
  Download,
  MonitorSmartphone,
  ShieldCheck,
  Smartphone,
  UserRoundCheck,
  HardDrive,
  CircleCheck,
  ChevronDown,
  RefreshCw,
  Trash2,
  Pause,
} from 'lucide-react'
import { mediaKind, enhanced } from './media.ts'
import {useListStatus} from './Coverage.tsx'
import { feedDate, feedCount } from './reputation.ts'
import { WarningUpdates, useUpdates } from './Updates.tsx'
import type { Kind } from './signals.ts'

type Shared = { file?: File; text?: string; error?: string }
export function receiveShared(
  data: Shared,
): { file: File | null; kind: Kind; text: string; error?: string } | null {
  const text = data.text?.trim() || ''
  if (data.error) return { text: '', kind: 'Message', file: null, error: data.error }
  if (data.file) {
    const kind = mediaKind(data.file)
    if (!kind)
      return { file: null, kind: 'Message', text: '', error: 'This shared file format is unsupported.' }
    return { text, kind, file: data.file }
  }
  return text ? { text, kind: /^https?:\/\/\S+$/i.test(text) ? 'Link' : 'Message', file: null } : null
}
let installation: (Event & { prompt?: () => Promise<void> }) | null = null
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  installation = e
  window.dispatchEvent(new Event('aegis-install'))
})
declare global {
  interface Window {
    aegisShare?: (data: Shared & { bytes?: string; mime?: string }) => void
  }
}
// Android posts one origin-targeted WebMessage after the document finishes loading.
// Install before React mounts so a cold start cannot lose the initial share.
if (location.origin === 'https://android.aegis.invalid') {
  window.addEventListener('message', (event) => {
    if (event.source !== null || (event.origin !== '' && event.origin !== 'null')) return
    if (typeof event.data !== 'string' || event.data.length > 12_000_000) return
    let value
    try {
      value = JSON.parse(event.data)
      if (!value || typeof value !== 'object') return
      if (value.text != null && (typeof value.text !== 'string' || value.text.length > 10000)) return
      if (value.error != null && typeof value.error !== 'string') return
      if (value.bytes != null && (typeof value.bytes !== 'string' || typeof value.mime !== 'string' ||
        !/^(image|audio|video)\/[A-Za-z0-9.+-]+$/.test(value.mime))) return
    } catch {
      return
    }
    const { text, bytes, mime, error } = value
    function deliver(attempts: number) {
      if (window.aegisShare) window.aegisShare({ text, bytes, mime, error })
      else if (attempts > 0) setTimeout(() => deliver(attempts - 1), 100)
    }
    deliver(40)
  })
}
export function setupShare(receive: (s: Shared) => void) {
  window.aegisShare = (s) => {
    if (s.bytes && s.mime) {
      const b = Uint8Array.from(atob(s.bytes), (c) => c.charCodeAt(0))
      s.file = new File([b], 'Shared media', { type: s.mime })
    }
    receive(s)
  }
  const share = async () => {
    if (
      !enhanced ||
      import.meta.env.DEV ||
      location.hostname === 'android.aegis.invalid' ||
      !('serviceWorker' in navigator)
    )
      return
    const key = location.hash.match(/^#share=([a-f0-9-]{36})$/)?.[1]
    if (key) history.replaceState(null, '', '/')
    try {
      const registration = await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' })
      if (!key) return
      const channel = new MessageChannel()
      channel.port1.onmessage = (e) => {
        receive(e.data)
        channel.port1.close()
      }
      registration.active?.postMessage({ key }, [channel.port2])
    } catch {
      if (key) receive({ error: 'Unable to receive this share. Paste it manually.' })
    }
  }
  void share()
  return () => {
    delete window.aegisShare
  }
}
type PackStatus = {
  saved?:string[]
  bytes: number
  total: number
  active: boolean
  current?: string
  error?: string
  done?: boolean
}
const size = (bytes: number) => Math.round(bytes / 1048576) + ' MB'
function OfflineFiles() {
  const [status, setStatus] = useState<PackStatus>()
  const [problem, setProblem] = useState('')
  const [working, setWorking] = useState(false)
  const [confirm, setConfirm] = useState(false)
  async function control(action: string) {
    if (action !== 'status') setProblem('')
    if (action === 'prepare' || action === 'remove') setWorking(true)
    try {
      const sw = navigator.serviceWorker.controller
      if (!sw) throw Error()
      const channel = new MessageChannel()
      let timeout: number
      const expire = () => {
        channel.port1.close()
        setWorking(false)
        setProblem('The offline service did not respond. Reload this app and check again.')
      }
      const restart = () => {
        clearTimeout(timeout)
        timeout = window.setTimeout(expire, 120000)
      }
      channel.port1.onmessage = ({ data }: { data: PackStatus }) => {
        if (data.total) setStatus(data)
        if (data.error) setProblem(data.error)
        if (data.done) {
          clearTimeout(timeout)
          channel.port1.close()
          if (action !== 'status' && action !== 'cancel') setWorking(false)
        } else restart()
      }
      sw.postMessage({ models: action }, [channel.port2])
      restart()
    } catch {
      setWorking(false)
      setProblem('Open the installed web app or reload the local preview to manage offline files.')
    }
  }
  useEffect(() => {
    const refresh = () => {
      if (navigator.serviceWorker.controller) void control('status')
    }
    refresh()
    navigator.serviceWorker.addEventListener('controllerchange', refresh)
    window.addEventListener('focus', refresh)
    return () => {
      navigator.serviceWorker.removeEventListener('controllerchange', refresh)
      window.removeEventListener('focus', refresh)
    }
  }, [])
  const ready = status && status.total>0 && status.bytes === status.total && !problem
  const active = working || status?.active
  return (
    <section className="panel results offline">
      <div className="pack-title">
        <h2>
          <HardDrive size={20} /> Offline checks
        </h2>
        {ready && (
          <span className="ready">
            <CircleCheck size={15} /> Ready offline
          </span>
        )}
      </div>
      <p>
        Save the language, image, speech analysis, English transcription and text recognition files in
        this browser. Basic checks work without the extra files.
      </p>
      {status ? (
        <>
          <progress aria-label="Offline files saved" value={status.bytes} max={status.total} />
          <div className="pack-title" role="status">
            <span>
              {size(status.bytes)} of {size(status.total)} saved
            </span>
            <span>
              {active
                ? 'Preparing files…'
                : ready
                  ? 'All files saved'
                  : status.bytes
                    ? 'Partly saved'
                    : 'Optional'}
            </span>
          </div>
          <details className="resources">
          <summary>Offline resource details</summary>
          <p>These files download from this app when a feature runs or when you choose to prepare all files. Your own content stays on this device.</p>
          {Object.entries({
            'English phishing':['models/text.onnx','models/vocab.txt'],
            'Image and video':['models/image.onnx'],
            'Speech patterns':['models/voice.onnx'],
            'English transcription':['models/transcript.onnx'],
            'English text recognition':['runtime/worker.min.js','runtime/eng.traineddata.gz','runtime/tesseract-core-lstm.wasm.js'],
            'Content Credentials':['runtime/credentials.mjs','runtime/c2pa.wasm'],
          }).map(([name,files])=>{
            const needed=files[0].startsWith('models/')?[...files,'inference.js','runtime/ort.wasm.bundle.min.mjs','runtime/ort-wasm-simd-threaded.wasm','runtime/ort-wasm-simd-threaded.mjs']:files
            const available=status.saved&&needed.every(file=>status.saved!.includes('/'+file))
            return <div key={name}><span>{name}</span><strong>{problem||!status.saved?'Unknown':available?'Saved':'Not fully saved'}</strong></div>
          })}
          <p>Saved files still need a compatible device and readable input. The English speech model flagged two of twelve human recordings in a small test.</p>
          </details>
          <div className="resultActions">
            {active ? (
              <button className="secondary" onClick={() => void control('cancel')}>
                <Pause size={16} /> Pause
              </button>
            ) : (
              !ready && (
                <button
                  className="secondary"
                  onClick={() => {
                    setConfirm(false)
                    void control('prepare')
                  }}
                >
                  <Download size={16} />
                  {status.bytes ? 'Resume download' : 'Prepare offline checks'}
                </button>
              )
            )}
            {!active && status.bytes > 0 && !confirm && (
              <button className="how" onClick={() => setConfirm(true)}>
                <Trash2 size={16} /> Remove offline files
              </button>
            )}
            {confirm && !active && (
              <>
                <p>
                  Remove the extra files from this browser? Saved checks and profiles will stay here.
                </p>
                <button
                  className="secondary"
                  onClick={() => {
                    setConfirm(false)
                    void control('remove')
                  }}
                >
                  Remove files
                </button>
                <button className="how" onClick={() => setConfirm(false)}>
                  Cancel
                </button>
              </>
            )}
            <button
              className="how check-files"
              aria-label="Refresh file status"
              onClick={() => void control('status')}
            >
              <RefreshCw size={15} />
            </button>
          </div>
          <p className="fine">
            Files are verified as they download. Your browser may clear offline storage if space runs
            low.
          </p>
        </>
      ) : (
        <p>Offline setup requires the local app service. Reload after the first visit.</p>
      )}
      {problem && (
        <p className="error" role="alert">
          {problem}
        </p>
      )}
    </section>
  )
}
export function Guard({ account }: { account?: () => void }) {
  useUpdates()
  const canStore =
    enhanced &&
    'serviceWorker' in navigator &&
    location.hostname !== 'android.aegis.invalid' &&
    !import.meta.env.DEV
  const list = useListStatus()
  const available = list === 'available'
  const [install, setInstall] = useState(Boolean(installation))
  useEffect(() => {
    const ready = () => setInstall(true)
    window.addEventListener('aegis-install', ready)
    return () => window.removeEventListener('aegis-install', ready)
  }, [])
  return (
    <section className="subpage">
      <h1>Aegis Guard</h1>
      <section className="panel results guard-summary">
        <div className="guard-icon">
          <ShieldCheck size={32} />
        </div>
        <div>
          <h2>On-device protection</h2>
          <p>Checks run when you submit an item. Browser and phone warnings require separate setup.</p>
        </div>
        <div className="guard-stats">
          <div>
            <span>Manual checks</span>
            <strong className="ready">
              <CircleCheck size={16} /> Available
            </strong>
          </div>
          <div>
            <span>Domain list</span>
            <strong className={available ? 'ready' : 'caution'}>
              {available ? feedCount.toLocaleString() + ' entries' : list}
            </strong>
          </div>
          <div>
            <span>{available ? 'List expires' : 'Snapshot date'}</span>
            <strong>
              {new Date(Date.parse(feedDate) + (available ? 604800000 : 0)).toLocaleDateString(
                undefined,
                { dateStyle: 'medium' },
              )}
            </strong>
          </div>
        </div>
        <p className="fine">
          CERT Polska and PhishDestroy. Updated{' '}
          {new Date(feedDate).toLocaleDateString(undefined, { dateStyle: 'medium' })}.{' '}
          {list==='loading'?'Checking the local snapshot…':available
            ? 'New threats may be missing.'
            : 'This build checks address structure only. Get a fresh list before relying on domain matches.'}
        </p>
        {location.hostname === '127.0.0.1' && (
          <p className="fine">
            To refresh or restore these lists on Windows, open <strong>Update warning lists.cmd</strong>{' '}
            in the local project folder.
          </p>
        )}
        {!canStore && (
          <p>
            {enhanced
              ? location.hostname==='android.aegis.invalid'?'This edition uses locally packaged models.':'Offline storage is not available in this browser.'
              : 'This edition uses local rules, QR scanning and media inspection. OCR and models require the full web version.'}
          </p>
        )}
      </section>
      <WarningUpdates />
      {canStore && <OfflineFiles />}
      <h2 className="setup-title">Set up protection</h2>
      <div className="panel results coverage">
        <details open>
          <summary>
            <MonitorSmartphone size={20} /> Guard for Chrome and Edge <ChevronDown size={17} />
          </summary>
          {enhanced && location.hostname !== 'android.aegis.invalid' ? (
            <a href="/Aegis-Guard.zip" download>
              <Download size={16} /> Download Guard
            </a>
          ) : (
            <p>Get the Guard ZIP from the full Aegis app on a computer.</p>
          )}
          <ol className="guard-steps">
            <li>Extract the Guard ZIP and open Extensions in Chrome or Edge.</li>
            <li>Enable Developer mode, choose Load unpacked and select the extracted folder.</li>
            <li>Pin Guard, then open it to check permissions and the current address.</li>
          </ol>
          <details>
            <summary>How checks and permissions work <ChevronDown size={17} /></summary>
            <p>
              <strong>Address checks. </strong>Guard checks the active address when you open it. Enable automatic warnings in the extension
              to check new top-level web addresses on this browser. A badge and notification flag
              suspicious destinations after navigation. Guard never blocks pages or saves browsing history.
              For a browser-reported server redirect, Guard can also warn about the original address.
            </p>
            <p>
              <strong>Optional permissions. </strong>Turn on Connection and redirect checks in Guard to inspect observed intermediate addresses
              and the browser’s connection status and certificate fingerprints on supported Chrome versions.
              This requests access to HTTP and HTTPS sites. Some redirects can still be missed.
            </p>
            <p>
              <strong>One-time checks. </strong>You can separately inspect sign-in and payment forms once
              on the current tab. Guard reads field types and form destinations without reading what you
              typed. The separate page check reads the top page’s structure and text locally, once per click.
              Revoke inspection permission in the popup.
            </p>
          </details>
        </details>
        <details>
          <summary>
            <Smartphone size={20} /> Share to Aegis <ChevronDown size={17} />
          </summary>
          <p>
            On supported devices, install the web app and select Aegis in the system Share menu. Review
            the shared item and choose Run check. On Android you can also use the separate test app.
          </p>
          {install && (
            <button
              className="secondary"
              onClick={async () => {
                await installation?.prompt?.()
                installation = null
                setInstall(false)
              }}
            >
              Install Aegis
            </button>
          )}
        </details>
        <details>
          <summary>
            <UserRoundCheck size={20} /> Family safety <ChevronDown size={17} />
          </summary>
          <p>
            Agree on a verification method in person. For an unexpected payment request, call the saved
            number first. Use an encrypted trust profile in History to keep your own record of what you
            verified.
          </p>
          {account && (
            <button className="secondary join" onClick={account}>
              Manage family circle
            </button>
          )}
        </details>
      </div>
    </section>
  )
}
