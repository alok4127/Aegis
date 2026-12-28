// Calibrate once per benign host, using only development domains in the training split.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { parse } from 'tldts'
import { lexicalMargin } from '../src/urlRisk.ts'
import { urlFeatures } from '../src/urlFeatures.ts'
import model from '../src/urlModel.json' with { type: 'json' }
import { createHash } from 'node:crypto'

const study = process.argv[2]
const seen = new Set()
const scores = []
for (const name of readdirSync(study)
  .filter((f) => /^train-\d+\.ndjson$/.test(f))
  .sort()
  .reverse()) {
  for (const row of readFileSync(join(study, name), 'utf8').trim().split('\n')) {
    const [raw, label] = JSON.parse(row)
    if (label !== 0) continue
    let url
    try {
      url = new URL(raw)
    } catch {
      continue
    }
    if (seen.has(url.host)) continue
    seen.add(url.host)
    const info = parse(url.hostname, { allowPrivateDomains: true })
    const key = createHash('sha256')
      .update(info.domain || url.hostname)
      .digest('hex')
    if (parseInt(key.slice(0, 8), 16) % 5 !== 0) continue
    url.pathname = '/'
    const features = urlFeatures(
      url,
      info.domainWithoutSuffix || '',
      info.subdomain || '',
      model.weights,
    )
    scores.push(lexicalMargin(url, features))
  }
}
if (!scores.length || !scores.every(Number.isFinite)) throw Error('Invalid calibration data')
scores.sort((a, b) => a - b)
const rootCutoff = scores[Math.ceil((scores.length - 1) * 0.9993)]
const path = new URL('../src/urlLexical.json', import.meta.url)
const artifact = JSON.parse(readFileSync(path, 'utf8'))
artifact.rootCutoff = rootCutoff
writeFileSync(path, JSON.stringify(artifact) + '\n')
console.log('Development hosts', scores.length, 'root threshold', rootCutoff)
