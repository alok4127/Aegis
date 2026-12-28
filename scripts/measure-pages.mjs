// Input is one inert JSON array per line. No fetching, rendering or logging page data.
import { createHash } from 'node:crypto'
import { createInterface } from 'node:readline'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { parse } from 'tldts'
import { analyze, limit } from '../src/engine.ts'
import { listed, feedStatus } from '../src/reputation.ts'

const [root, oldFile, mode, ...extra] = process.argv.slice(2)
if (!['pages', 'links'].includes(mode)) throw Error('Specify pages or links')
const old = JSON.parse(readFileSync(oldFile, 'utf8'))
if (feedStatus() !== 'available' || !old.hashes?.length) throw Error('Snapshots required')
const previous = new Set(old.hashes)
const prior = new Set(),
  seen = new Map(),
  conflicts = new Set()
const stats = { phishing: {}, benign: {} }
const hash = (s) => createHash('sha256').update(s).digest('hex')
function parseURL(raw) {
  try {
    const u = new URL(raw.trim().normalize('NFKC'))
    const host = u.hostname.replace(/\.$/, '')
    const info = parse(host, { allowPrivateDomains: true })
    return [u, hash(info.domain || host)]
  } catch {
    return []
  }
}
const files = readdirSync(root).filter(
  (f) => /^train-\d+\.ndjson$/.test(f) || (mode === 'links' && /^test-\d+\.ndjson$/.test(f)),
)
if (!files.length) throw Error('Missing training splits')
for (const f of [...files.map((f) => join(root, f)), ...extra]) {
  for (const line of readFileSync(f, 'utf8').split('\n')) {
    if (!line) continue
    const [, domain] = parseURL(JSON.parse(line)[0])
    if (domain) prior.add(domain)
  }
}
const warned = (r) => ['high', 'suspicious'].includes(r.level)
const lookup = (host) => listed(host, previous)
for await (const line of createInterface({ input: process.stdin, crlfDelay: Infinity })) {
  if (!line) continue
  let row
  try {
    row = JSON.parse(line)
  } catch {
    throw Error('Invalid row')
  }
  const [raw, label, source] = row
  if (
    ![0, 1].includes(label) ||
    typeof raw !== 'string' ||
    (mode === 'pages' && typeof source !== 'string')
  )
    throw Error('Invalid schema')
  const counter = label ? stats.phishing : stats.benign
  const add = (k) => (counter[k] = (counter[k] || 0) + 1)
  add('raw')
  const [url, key] = parseURL(raw)
  if (!url || !['http:', 'https:'].includes(url.protocol) || raw.length > limit) {
    add('unsupported')
    continue
  }
  if (prior.has(key)) {
    add('priorDomain')
    continue
  }
  const fingerprint = hash(url.href)
  if (seen.has(fingerprint)) {
    add('duplicate')
    if (seen.get(fingerprint) !== label) conflicts.add(fingerprint)
    continue
  }
  seen.set(fingerprint, label)
  let before
  try {
    before = await analyze('Link', raw, lookup)
  } catch (e) {
    if (!/Enter one website address/.test(e.message)) throw e
    add('rejected')
    continue
  }
  const current = await analyze('Link', raw)
  let checked = false
  const combined =
    mode === 'pages'
      ? await analyze('Link', raw, undefined, { pageSource: source, onPage: (ok) => (checked = ok) })
      : current
  if ([before, current, combined].some((r) => r.feed !== 'available')) throw Error('Feed unavailable')
  add('accepted')
  if (checked) add('content')
  if (warned(before)) add('old')
  if (warned(current)) add('newLists')
  if (warned(combined)) add('result')
  if (warned(combined) && !warned(before)) add('newWarnings')
  if (!warned(combined) && warned(before)) add('lostWarnings')
  if (combined.reasons.includes('pagePattern')) add('model')
}
console.log(JSON.stringify({ ...stats, conflictingDuplicateURLs: conflicts.size }, null, 2))
