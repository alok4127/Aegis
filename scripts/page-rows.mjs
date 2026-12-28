import { createInterface } from 'node:readline'
import { createWriteStream } from 'node:fs'
import { once } from 'node:events'
import { createHash } from 'node:crypto'
import { parse } from 'tldts'
import { pageFeatures } from '../src/pageFeatures.ts'
import { urlFeatures } from '../src/urlFeatures.ts'
import structure from '../src/urlModel.json' with { type: 'json' }
import { lexicalMargin } from '../src/urlRisk.ts'
const hash = (s) => createHash('sha256').update(s).digest('hex')
const seen = new Set()
const output = createWriteStream(process.argv[2])
for await (const line of createInterface({ input: process.stdin, crlfDelay: Infinity })) {
  let row
  try {
    row = JSON.parse(line)
  } catch {
    throw Error('Invalid page row')
  }
  const [raw, label, html] = row
  let url
  try {
    url = new URL(raw.trim().normalize('NFKC'))
  } catch {
    continue
  }
  const info = parse(url.hostname.replace(/\.$/, ''), { allowPrivateDomains: true })
  const key = hash(info.domain || url.hostname)
  if (!info.domain || raw.length > 10000 || seen.has(url.href)) continue
  seen.add(url.href)
  const page = pageFeatures(html, info.domain)
  if (!page) continue
  const keys = pageFeatures(html, info.domain, '', true)
  if (!output.write(keys.join(',') + '\n')) await once(output, 'drain')
  const values = urlFeatures(
    url,
    info.domainWithoutSuffix || '',
    info.subdomain || '',
    structure.weights,
  )
  const split = parseInt(key.slice(0, 8), 16) % 5 === 0
  console.log([+split, label, lexicalMargin(url, values), ...page.slice(1), ...values].join(','))
}
output.end()
await once(output, 'finish')
