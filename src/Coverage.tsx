import { useState, useEffect } from 'react'
import {
  ShieldCheck,
  ChevronRight,
  LockKeyhole,
  Database,
  HardDrive,
  ScanLine,
  CircleCheck,
  CircleHelp,
  ShieldAlert,
} from 'lucide-react'
import { feedDate, feedStatus, feedCount, loading } from './reputation.ts'
import { enhanced } from './media.ts'
import type { Report } from './signals.ts'

export function useListStatus() {
  const read=()=>loading?'loading' as const:feedStatus()
  const [status,setStatus]=useState(read)
  useEffect(()=>{
    const refresh=()=>setStatus(read())
    refresh()
    const timer=setInterval(refresh,60000)
    window.addEventListener('focus',refresh)
    window.addEventListener('aegis-lists',refresh)
    return ()=>{clearInterval(timer);window.removeEventListener('focus',refresh);window.removeEventListener('aegis-lists',refresh)}
  },[])
  return status
}
export function Coverage({open,privacy}:{open:()=>void;privacy:()=>void}){
  const status=useListStatus()
  return <div className="coverage-bar">
    <button onClick={open} aria-haspopup="dialog"><Database size={16}/>
    <span className={status==='expired'||status==='unavailable'?'caution':''}>{status==='available'?'Warning lists updated '+new Date(feedDate).toLocaleDateString(undefined,{dateStyle:'medium'}):status==='loading'?'Checking warning lists…':'Warning lists '+status+' · Address rules only'}</span>
    <ChevronRight size={15}/></button>
    <button onClick={privacy}><LockKeyhole size={15}/>Privacy controls</button>
  </div>
}
export function CoverageDetails() {
  const status=useListStatus()
  const [pack, setPack] = useState('Checking local files…')
  const web = enhanced && location.hostname !== 'android.aegis.invalid'
  useEffect(() => {
    const worker = navigator.serviceWorker?.controller
    if (!web || !worker) {
      setPack(
        web
          ? 'Reload the full app to check offline files.'
          : enhanced
            ? 'Model files are bundled with the Android app.'
            : 'This edition includes local rules and basic media checks.',
      )
      return
    }
    const channel = new MessageChannel()
    const timeout = setTimeout(() => setPack('Could not confirm offline files. Check Guard.'), 4000)
    channel.port1.onmessage = ({ data }) => {
      clearTimeout(timeout)
      setPack(
        data.total && data.bytes === data.total
          ? 'The complete model pack is stored in this browser.'
          : data.bytes
            ? 'Only part of the offline pack is saved. Resume in Guard.'
            : 'Extra models are not saved for offline use. Prepare them in Guard.',
      )
    }
    worker.postMessage({ models: 'status' }, [channel.port2])
    return () => {
      clearTimeout(timeout)
      channel.port1.close()
    }
  }, [web])
  return (
    <div className="prose">
      <h3>
        <ScanLine /> Aegis Check
      </h3>
      <p>
        Text, websites and selected files are analyzed on this device when you run a check. Aegis does
        not open submitted links.
      </p>
      <h3>
        <Database /> Domain warnings
      </h3>
      <p>
        {status==='loading'?'Checking the local snapshot…':status === 'available'
          ? feedCount.toLocaleString() + ' domain entries from CERT Polska and PhishDestroy.'
          : 'List ' + feedStatus() + '. Only address rules are available.'}{' '}
        Snapshot dated {new Date(feedDate).toLocaleDateString(undefined, { dateStyle: 'medium' })}.
        Expires {new Date(Date.parse(feedDate) + 7 * 86400000).toLocaleString()}.
      </p>
      <h3>
        <HardDrive /> Offline availability
      </h3>
      <p role="status">{pack}</p>
      <h3>
        <ShieldCheck /> Aegis Guard
      </h3>
      <p>
        Browser warnings need the Guard extension. Android notifications require a separate permission in
        the Android app. Check the switch in each integration. This page cannot see those permissions or
        monitor other apps.
      </p>
    </div>
  )
}

export function Evidence({ report: r, languageChecked }: { report: Report; languageChecked: boolean }) {
  const media = ['Image', 'Voice', 'Video'].includes(r.kind)
  const items: [string, boolean, string][] = []
  if (r.kind !== 'Link')
    items.push([
      'Request language',
      languageChecked,
      media
        ? 'Only readable text, context or a reviewed transcript can reveal what was requested.'
        : 'Selected patterns across English and regional languages. Nuance and unfamiliar wording can be missed.',
    ])
  if (r.kind === 'Link' || r.links || r.partial)
    items.push([
      'Address reputation',
      !!r.links && r.feed === 'available' && !r.partial,
      r.feed !== 'available'
        ? 'Domain list ' + r.feed + '. Address rules still apply.'
        : r.partial
          ? 'Some addresses were skipped.'
          : r.links + ' address checks. Destination pages and live certificates were not inspected.',
    ])
  if (media)
    items.push([
      'Media origin',
      false,
      'A file, signature or model score cannot establish who was present or whether an event happened.',
    ])
  if (['Email', 'Interaction', 'Voice', 'Video'].includes(r.kind))
    items.push([
      'Sender identity',
      false,
      'Confirm the request through a trusted contact you already have.',
    ])
  return (
    <details className="evidence">
      <summary>
        <CircleHelp size={17} /> What was checked and what remains uncertain
      </summary>
      {items.map(([name, ran, detail]) => (
        <div key={name}>
          {ran ? <CircleCheck size={17} /> : <ShieldAlert size={17} />}
          <div>
            <strong>
              {name} · {ran ? 'Checked' : 'Limited evidence'}
            </strong>
            <p>{detail}</p>
          </div>
        </div>
      ))}
    </details>
  )
}
