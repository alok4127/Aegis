import { consistency } from './stability.ts'
import { mono, audioQuality } from './audio.ts'
import { frameDifference, describeTimeline } from './timeline.ts'
import type { Kind } from './signals.ts'

async function provenance(file: File, signal: AbortSignal) {
  const prefix = 'Content Credentials · '
  const timeout = AbortSignal.timeout(18000)
  const stop = AbortSignal.any([signal, timeout])
  try {
    const path = '/runtime/credentials.mjs'
    const verification = import(/* @vite-ignore */ path).then((module) => module.verify(file, stop))
    const state = await Promise.race([
      verification,
      new Promise((_, reject) => {
        stop.addEventListener('abort', () => reject(stop.reason), { once: true })
      }),
    ])
    if (state === 'valid')
      return (
        prefix +
        'Embedded signature and file binding passed. Signer trust and the truth of the content remain unverified.'
      )
    if (state === 'invalid')
      return (
        prefix +
        'Embedded credentials failed validation. Request the original file. This alone cannot establish deception.'
      )
    if (state === 'missing')
      return prefix + 'No embedded credentials found. Many original files have none.'
  } catch {
    signal.throwIfAborted()
  }
  return prefix + 'Unable to validate this file. Verify the source independently.'
}
export const enhanced =
  !globalThis.document?.documentElement?.hasAttribute('data-standalone') &&
  /^https?:$/.test(location.protocol) &&
  window.isSecureContext &&
  location.hostname !== 'appassets.androidplatform.net'
export const formats = {
  Image: 'image/png,image/jpeg,image/webp',
  Voice: 'audio/wav,audio/x-wav,audio/mp3,audio/mpeg,audio/mp4,audio/ogg,audio/webm,audio/x-m4a',
  Video: 'video/mp4,video/webm',
}
export type MediaKind = keyof typeof formats
export function isMedia(k: Kind): k is MediaKind {
  return Object.hasOwn(formats, k)
}
export function mediaKind(file: File) {
  return (Object.keys(formats) as MediaKind[]).find((k) => formats[k].split(',').includes(file.type))
}
export async function validateFile(file: File, kind: MediaKind) {
  if (!file.size || file.size > (kind === 'Image' ? 12 : 40) * 1024 * 1024)
    throw Error('Choose a nonempty file up to ' + (kind === 'Image' ? 12 : 40) + ' MB.')
  const bytes = new Uint8Array(await file.slice(0, 32).arrayBuffer())
  const magic = String.fromCharCode(...bytes)
  const valid =
    kind === 'Image'
      ? /^(?:\x89PNG\r\n\x1a\n|\xff\xd8\xff|RIFF....WEBP)/s.test(magic)
      : kind === 'Voice'
        ? /^(?:RIFF....WAVE|ID3|OggS|....ftyp|\x1aE\xdf\xa3)/s.test(magic) ||
          (bytes[0] === 255 && bytes[1] >= 224)
        : /^(?:....ftyp|\x1aE\xdf\xa3)/s.test(magic)
  if (!valid || mediaKind(file) !== kind)
    throw Error('File format does not match the selected check. Choose a supported original file.')
}
export function predict(
  type: 'text' | 'voice' | 'image',
  inputs: (string | Float32Array)[],
  signal: AbortSignal,
  samples?: number[],
) {
  return new Promise<number>((resolve, reject) => {
    signal.throwIfAborted()
    const worker = new Worker('/inference.js', { type: 'module' })
    const finish = (score?: number) => {
      clearTimeout(timer)
      worker.terminate()
      signal.removeEventListener('abort', abort)
      if (typeof score === 'number' && Number.isFinite(score)) resolve(score)
      else reject(Error('Local model unavailable'))
    }
    const abort = () => finish()
    const timer = setTimeout(abort, 90000)
    signal.addEventListener('abort', abort)
    worker.onmessage = (e) => {
      if(samples && Array.isArray(e.data.scores)&&e.data.scores.length===inputs.length)samples.push(...e.data.scores)
      finish(e.data.score)
    }
    worker.onerror = (event)=>{event.preventDefault();abort()}
    worker.postMessage({ type, inputs })
  })
}
async function ocr(canvas: HTMLCanvasElement, signal: AbortSignal) {
  const {createWorker}=await import('tesseract.js')
  signal.throwIfAborted()
  const worker = await createWorker('eng', 1, {
    workerPath: '/runtime/worker.min.js',
    corePath: '/runtime/tesseract-core-lstm.wasm.js',
    langPath: '/runtime',
    workerBlobURL: false,
    cacheMethod: 'none',
    errorHandler: () => {},
  })
  const stop = () => {
    void worker.terminate()
  }
  signal.addEventListener('abort', stop)
  try {
    signal.throwIfAborted()
    const { data } = await worker.recognize(canvas)
    return data.text.trim()
  } finally {
    signal.removeEventListener('abort', stop)
    stop()
  }
}
function pixels(source: CanvasImageSource, width: number, height: number, model: boolean) {
  const canvas = document.createElement('canvas')
  const scale = model ? 440 / Math.min(width, height) : Math.min(1, 1600 / Math.max(width, height))
  canvas.width = model ? 384 : Math.round(width * scale)
  canvas.height = model ? 384 : Math.round(height * scale)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(
    source,
    (canvas.width - width * scale) / 2,
    (canvas.height - height * scale) / 2,
    width * scale,
    height * scale,
  )
  return canvas
}
function clipTensor(canvas: HTMLCanvasElement) {
  const n = 384 * 384
  const raw = canvas.getContext('2d')!.getImageData(0, 0, 384, 384).data
  const tensor = new Float32Array(n * 3)
  const means = [0.48145466, 0.4578275, 0.40821073],
    dev = [0.26862954, 0.26130258, 0.27577711]
  for (let c = 0; c < 3; c++)
    for (let i = 0; i < n; i++) tensor[c * n + i] = (raw[i * 4 + c] / 255 - means[c]) / dev[c]
  return tensor
}
async function waitFor(el: HTMLMediaElement, event: string, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const done = () => {
      clearTimeout(timeout)
      el.removeEventListener(event, ok)
      el.removeEventListener('error', fail)
      signal.removeEventListener('abort', fail)
    }
    const fail = () => {
      done()
      reject(Error('Cannot decode this media. Try a different format.'))
    }
    const ok = () => {
      done()
      resolve()
    }
    const timeout = setTimeout(fail, 12000)
    signal.addEventListener('abort', fail)
    el.addEventListener(event, ok)
    el.addEventListener('error', fail)
  })
}
export function recordingUrl(file: File) {
  const kind = mediaKind(file)
  if (kind !== 'Video' && kind !== 'Voice') throw Error('Choose a voice or video recording.')
  const url = URL.createObjectURL(file)
  // Only a browser-generated object ID can enter a media source. File origins are opaque.
  const id = url.slice(url.lastIndexOf('/') + 1)
  const prefix = location.protocol === 'file:' && url.startsWith('blob:null/')
    ? 'blob:null/' : 'blob:' + location.origin + '/'
  if (!/^[a-zA-Z0-9-]+$/.test(id) || url !== prefix + id) {
    URL.revokeObjectURL(url)
    throw Error('Only a local recording can be played.')
  }
  return prefix + encodeURIComponent(id)
}

export async function transcribe(
  file: File,
  kind: 'Voice' | 'Video',
  signal: AbortSignal,
  progress: (message: string) => void,
) {
  await validateFile(file, kind)
  signal.throwIfAborted()
  const player = document.createElement('video')
  const url = recordingUrl(file)
  player.muted = true
  player.preload = 'metadata'
  try {
    const ready = waitFor(player, 'loadedmetadata', signal)
    player.src = url
    await ready
    if (!Number.isFinite(player.duration) || player.duration > 300 || player.duration < 1)
      throw Error('For transcription, use a clip from one second to five minutes long.')
    if ((kind === 'Video') !== Boolean(player.videoWidth))
      throw Error('Choose the matching voice or video format.')
  } finally {
    player.removeAttribute('src')
    player.load()
    URL.revokeObjectURL(url)
  }
  signal.throwIfAborted()
  const ctx = new OfflineAudioContext(1, 1, 16000)
  const buffer = await ctx.decodeAudioData(await file.arrayBuffer()).catch(() => {
    throw Error('No readable audio track. Add the spoken words manually.')
  })
  signal.throwIfAborted()
  if (buffer.duration > 300 || buffer.duration < 1)
    throw Error('Use audio between one second and five minutes.')
  const samples = mono(buffer)
  if (audioQuality(samples) !== 'audible')
    throw Error('No clear speech detected. Try a recording with an audible voice.')
  progress('Loading English speech recognition…')
  return new Promise<string>((resolve, reject) => {
    const worker = new Worker('/inference.js', { type: 'module' })
    let timeout = window.setTimeout(stop, 120000)
    function finish() {
      clearTimeout(timeout)
      worker.terminate()
      signal.removeEventListener('abort', stop)
    }
    function stop() {
      finish()
      reject(Error('Speech recognition unavailable. Check your offline files or type the words below.'))
    }
    signal.addEventListener('abort', stop)
    worker.onerror = (event)=>{event.preventDefault();stop()}
    worker.onmessage = ({ data }) => {
      if (typeof data.progress === 'number') {
        clearTimeout(timeout)
        timeout = window.setTimeout(stop, 120000)
        progress('Transcribing English speech · ' + data.progress + '%')
      } else if (typeof data.text === 'string') {
        finish()
        if (data.text.trim().length < 3)
          reject(Error('Could not read enough speech. Add a transcript manually.'))
        else resolve(data.text)
      } else stop()
    }
    worker.postMessage({ type: 'transcript', inputs: [samples] }, [samples.buffer])
  })
}

export async function inspectMedia(
  kind: MediaKind,
  file: File,
  deep: boolean,
  signal: AbortSignal,
  progress: (s: string) => void,
) {
  await validateFile(file, kind)
  signal.throwIfAborted()
  const notes: string[] = [],
    texts: string[] = []
  const frames: Float32Array[] = []
  if (
    deep &&
    enhanced &&
    /^(image\/(jpeg|png|webp)|video\/mp4|audio\/(wav|mpeg|mp4))$/.test(file.type)
  ) {
    progress('Checking embedded Content Credentials locally…')
    notes.push(await provenance(file, signal))
    signal.throwIfAborted()
  }
  const model = async (type: 'voice' | 'image', inputs: Float32Array[]) => {
    progress('Running ' + (type === 'voice' ? 'speech' : 'visual') + ' model…')
    const name = type === 'voice' ? 'Synthetic speech' : 'AI-generated imagery'
    try {
      const samples:number[]=[]
      const score = await predict(type, inputs, signal,samples)
      if(type==='image'){
       const check=consistency(samples)
       const variants=kind==='Image'?'the original sample, a tighter crop and a JPEG copy':'the three sampled frames'
       if(check!=='consistent'){
        notes.push(name+' · Inconclusive. '+(check==='mixed'?'The model changed categories across '+variants+'.':'The comparison could not be completed.')+' Verify the source independently.')
        return
       }
       notes.push('The model gave the same category across '+variants+'. This cannot establish authenticity.')
      }else if(consistency(samples)==='mixed'){
        notes.push('The speech model changed categories across the audio samples. Treat the combined result as uncertain.')
      }
      if (type === 'voice') {
        const outcome =
          score >= 2
            ? 'Possible generation signal.'
            : score <= -2
              ? 'No strong signal. This cannot verify who spoke.'
              : 'Inconclusive result.'
        notes.push(
          'Synthetic speech · Experimental. ' +
            outcome +
            ' In a small test, this model flagged 2 of 12 human recordings. Verify requests by calling a number you already trust.',
        )
        return
      }
      notes.push(
        name +
          ' · ' +
          (score >= 2
            ? 'A possible generation signal was found. Verify independently.'
            : score <= -2
              ? 'No strong generation signal in the sample.'
              : 'Inconclusive model output.'),
      )
    } catch {
      notes.push(name + ' · Model unavailable.')
    }
    signal.throwIfAborted()
  }
  async function scanFrame(source: CanvasImageSource, w: number, h: number, read: boolean) {
    if (!w || !h || w * h > 32000000) throw Error('Use an image or video frame under 32 megapixels.')
    const canvas = pixels(source, w, h, false)
    const rgba = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height)
    const {default:jsQR}=await import('jsqr')
    signal.throwIfAborted()
    const code = jsQR(rgba.data, rgba.width, rgba.height)
    if (code?.data) {
      texts.push(code.data)
      notes.push('QR code found. Its text was checked without opening it.')
    }
    if(deep){
      const original=pixels(source,w,h,true)
      frames.push(clipTensor(original))
      if(kind==='Image'){
        const crop=document.createElement('canvas')
        crop.width=crop.height=384
        crop.getContext('2d', { willReadFrequently: true })!.drawImage(original,32,32,320,320,0,0,384,384)
        frames.push(clipTensor(crop))
        try{
          const blob=await new Promise<Blob|null>(resolve=>original.toBlob(resolve,'image/jpeg',0.65))
          if(!blob)throw Error()
          const copy=await createImageBitmap(blob)
          try{
            crop.getContext('2d')!.drawImage(copy,0,0)
            frames.push(clipTensor(crop))
          }finally{copy.close()}
        }catch{frames.length=0;notes.push('JPEG comparison unavailable. Visual model skipped.')}
        signal.throwIfAborted()
      }
    }
    if (deep && read) {
      progress('Reading visible English text…')
      try {
        const text = await ocr(canvas, signal)
        if (text) {
          texts.push(text)
          notes.push('Detected text included in the check. Recognition can make mistakes.')
        } else notes.push('No readable text detected.')
      } catch {
        notes.push('Text recognition unavailable.')
      }
    }
    signal.throwIfAborted()
  }
  if (kind === 'Image') {
    const bitmap = await createImageBitmap(file)
    try {
      notes.push(bitmap.width + ' × ' + bitmap.height + ' pixels · QR scan')
      const {default:exifr}=await import('exifr')
      signal.throwIfAborted()
      const meta = await exifr
        .parse(file, { pick: ['Software', 'Make', 'Model', 'DateTimeOriginal'], gps: false })
        .catch(() => null)
      notes.push(
        meta?.Software
          ? 'Software metadata present. Editing can be routine.'
          : meta?.Make || meta?.Model || meta?.DateTimeOriginal
            ? 'Camera or capture metadata present. It can be changed.'
            : 'No selected camera fields found. Missing metadata is common.',
      )
      await scanFrame(bitmap, bitmap.width, bitmap.height, true)
    } finally {
      bitmap.close()
    }
  } else {
    const url = recordingUrl(file)
    const player = document.createElement('video')
    player.muted = true
    player.preload = 'auto'
    player.playsInline = true
    try {
      const ready = waitFor(player, 'loadeddata', signal)
      player.src = url
      await ready
      const seconds = player.duration
      if (!Number.isFinite(seconds) || seconds <= 0 || seconds > 300)
        throw Error('Use a clip with a known duration of up to 5 minutes.')
      notes.push(seconds.toFixed(1) + ' seconds')
      if (kind === 'Video') {
        const keyframes = [0.15, 0.5, 0.85]
        const times =
          deep && seconds >= 2
            ? [0.03, 0.1, 0.15, 0.25, 0.35, 0.45, 0.5, 0.55, 0.65, 0.75, 0.85, 0.9, 0.97]
            : keyframes
        const scratch = document.createElement('canvas')
        scratch.width = 48
        scratch.height = 27
        const pixels = scratch.getContext('2d', { willReadFrequently: true })!
        const timeline = []
        let previous: Uint8ClampedArray | undefined
        for (const t of times) {
          signal.throwIfAborted()
          const ready = waitFor(player, 'seeked', signal)
          player.currentTime = seconds * t
          await ready
          pixels.drawImage(player, 0, 0, 48, 27)
          const current = pixels.getImageData(0, 0, 48, 27).data
          timeline.push({ time: seconds * t, change: previous ? frameDifference(previous, current) : 0 })
          previous = current
          if (keyframes.includes(t))
            await scanFrame(player, player.videoWidth, player.videoHeight, t === 0.5)
        }
        notes.push(describeTimeline(timeline))
        notes.push(
          'Three frames sampled for QR codes' +
            (deep ? ' and generated imagery. Text recognition was requested for the middle frame.' : '.'),
        )
      } else if (player.videoWidth) throw Error('This file contains video. Choose a voice recording.')
      if (kind === 'Voice' || deep) {
        try {
          const ctx = new OfflineAudioContext(1, 1, 16000)
          const data = await ctx.decodeAudioData(await file.arrayBuffer())
          if (kind === 'Video' && Math.abs(data.duration - seconds) > Math.max(0.5, seconds * 0.05)) {
            notes.push(
              'Audio and video durations differ by ' +
                Math.abs(data.duration - seconds).toFixed(1) +
                ' seconds. Trimming or encoding can explain the difference. Compare with the original.',
            )
          }
          signal.throwIfAborted()
          if (data.duration>300) throw Error('Audio exceeds the five-minute limit.')
          const samples = mono(data)
          let tones = 0
          const windows: Float32Array[] = []
          const count = Math.min(4, Math.ceil(samples.length / 64000))
          for (let i = 0; i < count; i++) {
            const start = Math.floor((i * Math.max(0, samples.length - 64000)) / Math.max(1, count - 1))
            const window = Float32Array.from(
              { length: 64000 },
              (_, j) => samples[(start + j) % samples.length],
            )
            const quality = audioQuality(window)
            if (quality === 'tone') tones++
            if (quality !== 'audible') continue
            const mean = window.reduce((a, b) => a + b, 0) / window.length
            const sd = Math.sqrt(window.reduce((a, b) => a + (b - mean) ** 2, 0) / window.length)
            if (sd > 0.003) windows.push(window.map((x) => (x - mean) / sd))
          }
          notes.push(
            windows.length
              ? windows.length + ' audible sample(s) across the audio track.'
              : tones
                ? 'Steady tone detected. Synthetic speech analysis skipped.'
                : 'Audio too quiet to assess.',
          )
          if (deep && windows.length && seconds >= 2) {
            notes.push('Speech model only. Ignore its result for music, tones or background noise.')
            await model('voice', windows)
          } else if (seconds < 2) notes.push('Clip too short for speech analysis.')
        } catch {
          if (kind === 'Voice') throw Error('Could not decode the sound. Try WAV or MP3.')
          notes.push('No decodable audio track.')
        }
      }
    } finally {
      player.removeAttribute('src')
      player.load()
      URL.revokeObjectURL(url)
    }
  }
  signal.throwIfAborted()
  if (frames.length) await model('image', frames)
  return { notes, text: texts.join('\n') }
}
