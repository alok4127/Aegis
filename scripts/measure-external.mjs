// Evaluate a labelled corpus without following any links. Exclude every
// registered domain present in either earlier split, including private suffixes.
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { parse } from 'tldts'
import { analyze, limit } from '../src/engine.ts'
import { feedStatus } from '../src/reputation.ts'

const [prior, path] = process.argv.slice(2)
if (!prior || !path) throw Error('Supply the original data directory and an independent NDJSON file.')
const hash = (s) => createHash('sha256').update(s).digest('hex')
const domains = new Set()
const counts = {}
const skipLists = process.argv.includes('--offline-rules')
if (!skipLists && feedStatus() !== 'available') throw Error('A current bundled snapshot is required.')
function count(label, key) {
  const k = (label ? 'phish' : 'benign') + ' ' + key
  counts[k] = (counts[k] || 0) + 1
}
function* read(file) {
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    if (!line) continue
    const [raw, label] = JSON.parse(line)
    if (typeof raw !== 'string' || ![0, 1].includes(label)) throw Error('Invalid input row')
    let url
    try {
      url = new URL(raw.trim().normalize('NFKC'))
    } catch {}
    const host = url?.hostname.replace(/\.$/, '')
    const domain = host && hash(parse(host, { allowPrivateDomains: true }).domain || host)
    yield { raw, label, url, domain }
  }
}
const files = readdirSync(prior).filter((f) => /^(train|test)-\d+\.ndjson$/.test(f))
for (const split of ['train', 'test'])
  if (!files.some((n) => n.startsWith(split + '-'))) throw Error('Missing earlier split.')
for (const name of files)
  for (const { domain } of read(join(prior, name))) if (domain) domains.add(domain)
// Also exclude domains used in other rounds of external development.
for (const extra of process.argv.slice(4).filter((p) => !p.startsWith('--'))) {
  for (const { domain } of read(extra)) if (domain) domains.add(domain)
}
const entries = new Map()
for (const { raw, label, url, domain } of read(path)) {
  count(label, 'raw')
  if (!domain || !['https:', 'http:'].includes(url.protocol) || raw.length > limit) {
    count(label, 'unsupported')
    continue
  }
  if (domains.has(domain)) {
    count(label, 'prior domain')
    continue
  }
  const key = hash(url.href)
  if (!entries.has(key)) entries.set(key, { raw, label })
  else {
    const item = entries.get(key)
    if (label !== item.label) item.conflict = true
    count(label, 'duplicate')
  }
}
for (const { raw, label, conflict } of entries.values()) {
  if (conflict) {
    count(label, 'conflicting label')
    continue
  }
  let result
  try {
    result = await analyze('Link', raw, skipLists ? async () => false : undefined)
  } catch (error) {
    if (!/Enter one website address/.test(error.message)) throw error
    count(label, 'rejected')
    continue
  }
  if (!skipLists && result.feed !== 'available') throw Error('Warning list unavailable')
  count(label, 'evaluated')
  if (['high', 'suspicious'].includes(result.level)) {
    count(label, 'warned')
    if (result.reasons.includes('urlPattern')) count(label, 'model')
    if (result.reasons.includes('listed')) count(label, 'listed')
  }
}
console.log(JSON.stringify(counts, null, 2))
