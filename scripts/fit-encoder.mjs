import { tokens, bins, lexicalFeatures } from '../src/lexical.ts'
import { writeFileSync, createWriteStream } from 'node:fs'
import { once } from 'node:events'
import { join } from 'node:path'
import { urlFeatures } from '../src/urlFeatures.ts'

export async function trainEncoder(root, records, pairs, count) {
  const data = []
  for (const { url, label, validation, fold } of records()) {
    if (validation) continue
    const [host, path] = tokens(url)
    data.push({ host: Int32Array.from(host), path: Int32Array.from(path), label, fold })
  }
  // Online logistic regression with per-bucket adaptive steps. Grouped out-of-fold
  // scores keep tree training from seeing the address labels used by its encoder.
  function fit(heldOut) {
    const weight = new Float64Array(bins)
    const sum = new Float64Array(bins).fill(1)
    const order = Int32Array.from(data.keys())
    let seed = 145672
    for (let epoch = 0; epoch < 8; epoch++) {
      for (let i = order.length - 1; i > 0; i--) {
        seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
        const j = seed % (i + 1)
        const tmp = order[j]
        order[j] = order[i]
        order[i] = tmp
      }
      for (let i = 0; i < order.length; i++) {
        const row = data[order[i]]
        if (row.fold === heldOut) continue
        for (const keys of [row.host, row.path]) {
          if (keys.length < 2) continue
          let margin = 0
          for (let j = 0; j < keys.length; j++) margin += weight[keys[j]]
          const gradient = 1 / (1 + Math.exp(-margin)) - row.label
          const step = 0.22 / Math.sqrt(keys.length)
          for (let j = 0; j < keys.length; j++) {
            const k = keys[j]
            const g = gradient + 0.0005 * weight[k]
            sum[k] += g * g
            weight[k] -= (step * g) / Math.sqrt(sum[k])
          }
        }
      }
    }
    return Int8Array.from(weight, (v) => Math.max(-127, Math.min(127, Math.round(32 * v))))
  }
  const models = [0, 1, 2, -1].map(fit)
  writeFileSync(join(root, 'lexical.txt'), Buffer.from(models[3].buffer).toString('base64'))
  const out = createWriteStream(join(root, 'enhanced.csv'))
  for (const { url, label, validation, fold, base, sub, augment, tag } of records()) {
    const weights = models[validation ? 3 : fold]
    const write = () =>
      out.write(
        [
          +validation,
          label,
          ...urlFeatures(url, base, sub, pairs),
          ...lexicalFeatures(url, weights),
        ].join(',') + '\n',
      )
    if (!write()) await once(out, 'drain')
    count(tag + (validation ? ' dev' : ' fit'))
    if (augment && url.pathname !== '/') {
      count(tag + ' masked')
      url.pathname = '/'
      if (!write()) await once(out, 'drain')
    }
  }
  out.end()
  await once(out, 'finish')
}
