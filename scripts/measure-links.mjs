// Offline benchmark. Input files are JSON lines of [url, 0 (benign) or 1 (phishing)].
// Never visit, log, or include these addresses in the released app.
import { readFileSync, readdirSync, createWriteStream, writeFileSync } from 'node:fs'
import { once } from 'node:events'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { parse } from 'tldts'
import { analyze, limit } from '../src/engine.ts'
import { feedStatus, listed } from '../src/reputation.ts'
import { urlFeatures, pairs, alphabet } from '../src/urlFeatures.ts'

const [root, mode] = process.argv.slice(2)
if (!root || !['train', 'dev', 'test'].includes(mode))
  throw Error('Supply a data directory and train, dev or test.')
const fp = (s) => createHash('sha256').update(s).digest('hex')
const useLists = process.argv.includes('--lists')
if (useLists && feedStatus() !== 'available') throw Error('No current local snapshot')
const lookup = useLists ? listed : async () => false
const stats = {}
function count(key) {
  stats[key] = (stats[key] ?? 0) + 1
}
// Process all training domains first to exclude overlaps from the test split.
const files = readdirSync(root)
  .filter((name) => /^(train|test)-\d+\.ndjson$/.test(name))
  .sort()
  .reverse()
if (
  !files.some((n) => n.startsWith('train-')) ||
  (mode === 'test' && !files.some((n) => n.startsWith('test-')))
)
  throw Error('Missing split')

function* records(recordCounts = false) {
  const domains = new Set(),
    seen = new Set()
  for (const file of files) {
    const training = file.startsWith('train-')
    if (!training && mode !== 'test') continue
    for (const line of readFileSync(join(root, file), 'utf8').split('\n')) {
      if (!line) continue
      const [raw, label] = JSON.parse(line)
      if (typeof raw !== 'string' || ![0, 1].includes(label)) throw Error('Invalid input schema')
      const tag = label ? 'phish' : 'benign'
      const measuring = recordCounts && (mode === 'test') !== training
      if (measuring) count(tag + ' raw')
      let url
      try {
        url = new URL(raw.trim().normalize('NFKC'))
      } catch {}
      if (!url || !['https:', 'http:'].includes(url.protocol) || raw.length > limit) {
        if (measuring) count(tag + ' unsupported')
        continue
      }
      const host = url.hostname.replace(/\.$/, '')
      const info = parse(host, { allowPrivateDomains: true })
      const key = fp(info.domain || host)
      if (mode === 'test' && training) {
        domains.add(key)
        continue
      }
      if (domains.has(key)) {
        if (measuring) count(tag + ' seen domain')
        continue
      }
      const id = fp(url.href)
      if (seen.has(id)) {
        if (measuring) count(tag + ' duplicate')
        continue
      }
      seen.add(id)
      const validation = training && parseInt(key.slice(0, 8), 16) % 5 === 0
      yield {
        url,
        raw,
        label,
        tag,
        validation,
        augment: !validation && parseInt(id.slice(0, 8), 16) % 4 === 0,
        base: info.domainWithoutSuffix || '',
        sub: info.subdomain || '',
      }
    }
  }
}

if (mode === 'train') {
  // Learn smoothed character-pair log ratios on fit domains alone.
  const counts = Array.from({ length: 3 }, () =>
    [0, 1].map(() => new Float64Array(alphabet ** 2).fill(50)),
  )
  for (const { validation, base, sub, url, label } of records()) {
    if (validation) continue
    const texts = [base, sub.replace(/^www(?:\.|$)/, ''), url.pathname]
    texts.forEach((text, i) => {
      for (const key of new Set(pairs(text))) counts[i][label][key]++
    })
  }
  const weights = counts.map(([good, bad]) => {
    const ratio = good.reduce((n, v) => n + v) / bad.reduce((n, v) => n + v)
    return Array.from(good, (v, i) => Math.round(100 * Math.log((ratio * bad[i]) / v)))
  })
  writeFileSync(join(root, 'pairs.json'), JSON.stringify(weights))
  const csv = createWriteStream(join(root, 'features.csv'))
  for (const { validation, url, label, base, sub, tag, augment } of records(true)) {
    const features = urlFeatures(url, base, sub, weights)
    if (!csv.write([+validation, label, ...features].join(',') + '\n')) await once(csv, 'drain')
    // Path dropout for both classes counters source-specific differences in
    // the frequency of bare addresses. Never augment validation or test rows.
    if (augment && url.pathname !== '/') {
      url.pathname = '/'
      const masked = urlFeatures(url, base, sub, weights)
      if (!csv.write([0, label, ...masked].join(',') + '\n')) await once(csv, 'drain')
      count(tag + ' masked')
    }
    count(tag + (validation ? ' dev' : ' fit'))
  }
  csv.end()
  await once(csv, 'finish')
} else {
  for (const { validation, raw, tag } of records(true)) {
    if (mode === 'dev' && !validation) continue
    let report
    try {
      report = await analyze('Link', raw, lookup)
    } catch (e) {
      if (!/Enter one website address/.test(e.message)) throw e
      count(tag + ' rejected')
      continue
    }
    if (useLists && report.feed !== 'available') throw Error('Local snapshot unavailable')
    count(tag + ' evaluated')
    if (['high', 'suspicious'].includes(report.level)) {
      count(tag + ' warned')
      for (const reason of report.reasons) count(tag + ' ' + reason)
    }
  }
}
console.log(stats)
