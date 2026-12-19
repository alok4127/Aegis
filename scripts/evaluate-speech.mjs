import { chromium } from 'playwright-core'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
const root = join(process.env.LOCALAPPDATA, 'Aegis', 'build-cache', 'speech-evaluation-05')
const rows = JSON.parse(readFileSync(join(root, 'references.json'), 'utf8'))
const b = await chromium.launch({ channel: 'chrome' })
const scores = []
try {
  const page = await b.newPage()
  const origin = 'http://127.0.0.1:4175/'
  await page.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : r.abort()))
  await page.goto(origin)
  for (const type of ['human', 'synthetic']) {
    for (const { index } of rows) {
      const file = type + '-' + index + (type === 'human' ? '.flac' : '.wav')
      const score = await page.evaluate(
        async (encoded) => {
          const ctx = new OfflineAudioContext(1, 1, 16000)
          const data = await ctx.decodeAudioData(
            Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0)).buffer,
          )
          if (data.duration < 2) return null
          const samples = data.getChannelData(0)
          const inputs = []
          const count = Math.min(4, Math.ceil(samples.length / 64000))
          for (let i = 0; i < count; i++) {
            const start = Math.floor((i * Math.max(0, samples.length - 64000)) / Math.max(1, count - 1))
            const segment = Float32Array.from(
              { length: 64000 },
              (_, j) => samples[(start + j) % samples.length],
            )
            const mean = segment.reduce((a, b) => a + b, 0) / segment.length
            const sd = Math.sqrt(segment.reduce((a, b) => a + (b - mean) ** 2, 0) / segment.length)
            if (sd > 0.003) inputs.push(segment.map((x) => (x - mean) / sd))
          }
          if (!inputs.length) return null
          const worker = new Worker('/inference.js', { type: 'module' })
          try {
            return await new Promise((resolve, reject) => {
              const timeout = setTimeout(() => reject(Error('Inference timed out')), 90000)
              worker.onmessage = ({ data }) => {
                clearTimeout(timeout)
                Number.isFinite(data.score) ? resolve(data.score) : reject(Error('Inference failed'))
              }
              worker.onerror = () => reject(Error('Worker failed'))
              worker.postMessage({ type: 'voice', inputs })
            })
          } finally {
            worker.terminate()
          }
        },
        readFileSync(join(root, file)).toString('base64'),
      )
      scores.push({ type, score })
      console.log(type, index + 1, score === null ? 'excluded' : score.toFixed(2))
    }
  }
} finally {
  await b.close()
}
const table = ['human', 'synthetic'].map((type) => {
  const subset = scores.filter((s) => s.type === type)
  const usable = subset.filter((s) => s.score !== null)
  return [
    type,
    subset.length,
    usable.filter((s) => s.score >= 2).length,
    usable.filter((s) => s.score <= -2).length,
    usable.filter((s) => Math.abs(s.score) < 2).length,
    subset.length - usable.length,
  ].join(' | ')
})
const report = [
  '# Speech model evaluation',
  '',
  'Local run on ' +
    new Date().toISOString().slice(0, 10) +
    '. The first 12 recordings in file order from the public [LibriSpeech subset](https://huggingface.co/datasets/hf-internal-testing/librispeech_asr_dummy/tree/5be91486e11a2d616f4ec5db8d3fd248585ac07a/clean) and 12 Windows speech synthesis versions of the same utterances. The browser runs the shipped WavLM worker on up to four four-second samples per clip. Scores at least 2 indicate a possible generation signal. Scores at most −2 indicate no strong signal. Exclusions cover clips under two seconds or without an audible sample.',
  '',
  'Input | Total | Possible generation | No strong signal | Inconclusive | Excluded',
  '---|---:|---:|---:|---:|---:',
  ...table,
  '',
  'For human recordings a positive is a false warning. For synthesized recordings a negative is a missed signal. Do not interpret an inconclusive result as a negative. This narrow diagnostic uses one speech collection and one synthesizer. It cannot establish accuracy on cloned voices, phone audio, fraud, other languages or unseen generators. No thresholds were fitted to these clips.',
  '',
  'Source recordings by V. Panayotov, G. Chen, D. Povey and S. Khudanpur, [LibriSpeech ASR corpus](https://www.openslr.org/12/), via Hugging Face, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Audio was resampled for local inference. Synthetic controls used the associated transcripts. No evaluation audio is in the release.',
  '',
].join('\n')
writeFileSync('SPEECH-EVALUATION.md', report)
console.log(report)
