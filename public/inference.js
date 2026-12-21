import * as ort from './runtime/ort.wasm.bundle.min.mjs'
ort.env.wasm.wasmPaths = new URL('./runtime/', self.location.href).href
ort.env.wasm.numThreads = 1
ort.env.logLevel = 'error'
const expected = {
  transcript: 'cd5040c147381580ed73258143dd8e0c28e800a09e74ee42ee2b3e8cb4d760a3',
  image: 'd7bb021fc2622d1f746da29010ef02d07028a76ab8c7759b0406c1d6763d1e72',
  voice: '81ecdf5bb8b9f7755718a26e16d2d1dbc0087339daaa14666ff3a1f03a513e73',
  text: 'ef6330f3f756e45e17a67bc7d7bc0c41996bee52b28ba7b1b537342866436530',
  vocab: '07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3',
}
const sources = Object.freeze({
  transcript: './models/transcript.onnx',
  voice: './models/voice.onnx',
  image: './models/image.onnx',
  text: './models/text.onnx',
  vocab: './models/vocab.txt',
})
async function weights(name) {
  if (typeof name !== 'string' || !Object.hasOwn(sources, name)) throw Error()
  const response = await fetch(sources[name], { redirect: 'error', mode: 'same-origin' })
  if (!response.ok) throw Error()
  const bytes = await response.arrayBuffer()
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  if (
    Array.from(new Uint8Array(digest), (n) => n.toString(16).padStart(2, '0')).join('') !==
    expected[name]
  )
    throw Error()
  return new Uint8Array(bytes)
}
async function tokenize(text) {
  const vocab = new Map(
    new TextDecoder()
      .decode(await weights('vocab'))
      .split(/\r?\n/)
      .map((v, i) => [v, i]),
  )
  const ids = [101]
  for (const word of text
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .match(/[a-z0-9]+|[^\s]/gu) || []) {
    const parts = []
    let i = 0
    while (i < word.length) {
      let end = Math.min(word.length, i + 100)
      while (end > i && !vocab.has((i ? '##' : '') + word.slice(i, end))) end--
      if (end === i) {
        parts.splice(0, parts.length, 100)
        break
      }
      parts.push(vocab.get((i ? '##' : '') + word.slice(i, end)))
      i = end
    }
    ids.push(...parts)
    if (ids.length >= 511) break
  }
  return [...ids.slice(0, 511), 102]
}
// Character IDs follow the pinned Wav2Vec2 vocabulary. CTC repeats collapse
// unless separated by the blank token. Discard audio padding at chunk edges.
const chars = "     etaonihsrdlumwcfgypbvk'xjqz"
async function transcribe(model, samples) {
  const stride = 12 * 16000,
    pad = 16000
  let previous = 0,
    text = ''
  for (let start = 0; start < samples.length; start += stride) {
    const left = Math.max(0, start - pad)
    const end = Math.min(samples.length, start + stride)
    const right = Math.min(samples.length, end + pad)
    const range = samples.subarray(left, right)
    let mean = 0,
      variance = 0
    for (const x of range) mean += x
    mean /= range.length
    for (const x of range) variance += (x - mean) ** 2
    variance /= range.length
    if (variance > 0.003 ** 2) {
      const scale = Math.sqrt(variance + 1e-7)
      const waveform = range.map((x) => (x - mean) / scale)
      const tensor = new ort.Tensor('float32', waveform, [1, waveform.length])
      const out = await model.run({ [model.inputNames[0]]: tensor })
      const result = out[model.outputNames[0]]
      const [, frames, width] = result.dims
      if (width !== chars.length || !frames) throw Error('Invalid speech output')
      const data = result.data
      for (let i = 0; i < frames; i++) {
        const centre = left + 200 + i * 320
        if (centre < start || centre >= end) continue
        let best = 0
        for (let k = 1; k < width; k++) if (data[i * width + k] > data[i * width + best]) best = k
        if (best !== previous && best >= 4) text += chars[best]
        previous = best
      }
      tensor.dispose()
      result.dispose()
    } else {
      previous = 0
      text += ' '
    }
    self.postMessage({ progress: Math.round((100 * end) / samples.length) })
  }
  return text.replace(/\s+/g, ' ').trim()
}
self.onmessage = async (event) => {
  if (event.origin && event.origin !== self.location.origin) return
  try {
    const { type, inputs } = event.data
    if (type === 'vocab' || !Array.isArray(inputs)) throw Error()
    const model = await ort.InferenceSession.create(await weights(type), {
      executionProviders: ['wasm'],
    })
    if (type === 'transcript') {
      const text = await transcribe(model, inputs[0])
      self.postMessage({ text })
      return
    }
    const scores = []
    for (const input of inputs) {
      let feeds
      if (type === 'text') {
        const ids = await tokenize(input)
        const shape = [1, ids.length]
        feeds = {
          input_ids: new ort.Tensor('int64', BigInt64Array.from(ids, BigInt), shape),
          attention_mask: new ort.Tensor('int64', new BigInt64Array(ids.length).fill(1n), shape),
        }
      } else
        feeds = {
          [model.inputNames[0]]: new ort.Tensor(
            'float32',
            input,
            type === 'image' ? [1, 3, 384, 384] : [1, 64000],
          ),
        }
      const result = await model.run(feeds)
      const logits = result[model.outputNames[0]].data
      if (type === 'text') {
        const values = Array.from(logits, (n) => Math.exp(n - Math.max(...logits)))
        scores.push((values[1] + values[3]) / values.reduce((a, b) => a + b, 0))
      } else scores.push(type === 'voice' ? logits[1] - logits[0] : logits[0])
    }
    if (!scores.length || !scores.every(Number.isFinite)) throw Error()
    self.postMessage({ scores, score: scores.reduce((a, b) => a + b, 0) / scores.length })
  } catch {
    self.postMessage({ error: true })
  }
}
