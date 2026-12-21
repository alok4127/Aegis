import { chromium } from 'playwright-core'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { cache } from './cache.mjs'
const root = join(cache, 'speech-evaluation-05')
const files = JSON.parse(readFileSync(join(root, 'references.json'), 'utf8'))
function words(s) {
  return s.toLowerCase().match(/[a-z]+(?:'[a-z]+)*/g) ?? []
}
function errors(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (const x of a) {
    const next = [row[0] + 1]
    for (let j = 0; j < b.length; j++)
      next.push(Math.min(1 + row[j + 1], 1 + next[j], row[j] + Number(x !== b[j])))
    row = next
  }
  return row[b.length]
}
assert.equal(errors(words('one two three'), words('one four five three')), 2)
assert.equal(errors(words('one two three'), []), 3)
assert.equal(errors(words("Hi it's me"), words("hi IT'S me.")), 0)
const browser = await chromium.launch({ channel: 'chrome' })
const table = []
try {
  const page = await browser.newPage({ serviceWorkers: 'block' })
  const origin = 'http://127.0.0.1:4175/'
  await page.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : r.abort()))
  await page.goto(origin)
  for (const type of ['human', 'synthetic']) {
    for (const narrow of [false, true]) {
      let count = 0,
        edits = 0,
        empty = 0
      for (const { index, text } of files) {
        const buffer = readFileSync(
          join(root, type + '-' + index + (type === 'human' ? '.flac' : '.wav')),
        )
        const result = await page.evaluate(
          async ({ base64, narrow }) => {
            const ctx = new OfflineAudioContext(1, 1, 16000)
            const audio = await ctx.decodeAudioData(
              Uint8Array.from(atob(base64), (x) => x.charCodeAt(0)).buffer,
            )
            let samples = audio.getChannelData(0)
            if (narrow) {
              const low = new OfflineAudioContext(1, Math.ceil(samples.length / 2), 8000)
              const src = low.createBufferSource()
              src.buffer = audio
              src.connect(low.destination)
              src.start()
              const small = (await low.startRendering()).getChannelData(0)
              samples = Float32Array.from(samples, (_, i) => Math.round(small[i >> 1] * 127) / 127)
            }
            const worker = new Worker('/inference.js', { type: 'module' })
            try {
              return await new Promise((resolve, reject) => {
                const timeout = setTimeout(() => reject(Error('timeout')), 120000)
                worker.onmessage = ({ data }) => {
                  if (typeof data.progress === 'number') return
                  clearTimeout(timeout)
                  if (typeof data.text !== 'string') reject(Error('transcription error'))
                  else resolve(data.text)
                }
                worker.onerror = () => reject(Error('worker error'))
                worker.postMessage({ type: 'transcript', inputs: [samples] })
              })
            } finally {
              worker.terminate()
            }
          },
          { base64: buffer.toString('base64'), narrow },
        )
        const reference = words(text)
        assert.ok(reference.length)
        edits += errors(reference, words(result))
        count += reference.length
        empty += Number(!result.trim())
      }
      const row = [
        type,
        narrow ? '8 kHz, 8-bit simulation' : 'original',
        files.length,
        count,
        edits,
        ((100 * edits) / count).toFixed(1) + '%',
        empty,
      ].join(' | ')
      console.log(row)
      table.push(row)
    }
  }
} finally {
  await browser.close()
}
writeFileSync(
  'TRANSCRIPTION.md',
  [
    '# Local transcription robustness',
    '',
    'The installed English speech recognizer processed the same recordings described in [the speech report](SPEECH-EVALUATION.md) with their reference transcripts. Each recording was also resampled to 8 kHz, quantized to approximately eight bits and repeated back to 16 kHz. This is a controlled reduction in quality. Real phone networks and codecs differ.',
    '',
    'Group | Input | Clips | Reference words | Edits | Word error rate | Empty transcripts',
    '---|---|---:|---:|---:|---:|---:',
    ...table,
    '',
    'Word error rate divides the total word insertions, deletions and substitutions by the number of reference words. Scoring ignores case and punctuation except internal apostrophes. Empty transcripts count as deletions. This small English read-speech sample can overlap with model training. It cannot validate real-world performance, speaker identity or media authenticity. Review amounts, names and requests against the recording before running a text check.',
    '',
    'Run npm run evaluate:words with the local server and the speech evaluation cache available. No audio or transcripts are included in this report.',
    '',
  ].join('\n'),
)
