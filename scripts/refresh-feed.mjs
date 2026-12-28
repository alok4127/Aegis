// Maintenance only. The app never calls this endpoint or submits a URL.
import { createHash } from 'node:crypto'
import { writeFile, rename, readFile, mkdir } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import { getDomain } from 'tldts'
import { domainToASCII } from 'node:url'

async function getFeed(url, request) {
  const res = await request(url, { cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(30000) })
  if (!res.ok) throw new Error(new URL(url).host + ' returned ' + res.status)
  const date = new Date(res.headers.get('last-modified') || res.headers.get('date') || '')
  const age = Date.now() - date.getTime()
  if (!(age >= -3600000 && age < 86400000)) throw new Error('Unexpected feed timestamp: ' + date)
  const chunks = []
  let total = 0
  for await (const chunk of res.body) {
    total += chunk.length
    if (total > 25e6) throw new Error('Unexpected feed size')
    chunks.push(chunk)
  }
  const data = Buffer.concat(chunks).toString('utf8')
  const domains = new Set()
  for (const line of data.trim().split(/\s+/)) {
    if (!/^[\p{L}\p{N}._-]+$/u.test(line)) continue
    const host = domainToASCII(line.toLowerCase())
    if (host.length > 253 || !getDomain(host, { allowPrivateDomains: true })) continue
    domains.add(createHash('sha256').update(host).digest('base64').slice(0, 16))
  }
  if (domains.size < 1000 || domains.size > 500000) throw new Error('Unexpected number of domains')
  return { date: date.toISOString(), hashes: [...domains].sort() }
}
export async function loadLists(request = fetch) {
  const [cert, international] = await Promise.all([
    getFeed('https://hole.cert.pl/domains/v2/domains.txt', request),
    getFeed(
      'https://raw.githubusercontent.com/phishdestroy/destroylist/main/rootlist/formats/primary_active/domains.txt',
      request,
    ),
  ])
  return {
    date: [cert.date, international.date].sort()[0],
    hashes: [...new Set([...cert.hashes, ...international.hashes])].sort(),
    sources: [
      { name: 'CERT Polska', date: cert.date, count: cert.hashes.length },
      { name: 'PhishDestroy', date: international.date, count: international.hashes.length },
    ],
  }
}
const hash = (b) => createHash('sha256').update(b).digest('hex')
async function replace(target, bytes) {
  const temp = target + '.' + randomUUID() + '.tmp'
  await writeFile(temp, bytes, { flag: 'wx' })
  await rename(temp, target)
}

export async function refresh({
  target = fileURLToPath(new URL('../src/feed.json', import.meta.url)),
  directory = join(homedir(), 'Aegis Backups', 'Warning lists'),
  request = fetch,
  build,
  rollback = false,
} = {}) {
  const previous = await readFile(target)
  const old = JSON.parse(previous)
  const marker = join(directory, 'previous.txt')
  let next
  if (rollback) {
    const id = (await readFile(marker, 'utf8')).trim()
    if (!/^[a-f0-9]{64}$/.test(id)) throw Error('Invalid rollback reference')
    next = await readFile(join(directory, id + '.json'))
    if (hash(next) !== id) throw Error('The previous list failed verification')
    JSON.parse(next)
  } else {
    const updated = await loadLists(request)
    for (const source of updated.sources) {
      const prior = old.sources?.find((s) => s.name === source.name)
      if (
        prior &&
        (source.date < prior.date || source.count < prior.count * 0.5 || source.count > prior.count * 2)
      )
        throw Error('Unexpected change in ' + source.name + '. Review the source before updating.')
    }
    next = Buffer.from(JSON.stringify(updated) + '\n')
  }
  if (previous.equals(next)) return 'Lists unchanged.'
  await mkdir(directory, { recursive: true })
  const id = hash(previous)
  const archive = join(directory, id + '.json')
  try {
    await writeFile(archive, previous, { flag: 'wx' })
  } catch (e) {
    if (e.code !== 'EEXIST') throw e
  }
  if (hash(await readFile(archive)) !== id) throw Error('Could not verify the recovery copy')
  if (hash(await readFile(target)) !== id) throw Error('The list changed in another process')
  await replace(marker, id + '\n')
  await replace(target, next)
  if (build) {
    try {
      await build()
    } catch (error) {
      if (hash(await readFile(target)) !== hash(next))
        throw Error('A concurrent edit prevented automatic rollback.')
      await replace(target, previous)
      try {
        await build()
      } catch {
        throw Error('Previous list restored. Rebuild the project with npm run build.')
      }
      throw Error('Previous list and build restored. ' + error.message)
    }
  }
  const result = JSON.parse(next)
  return result.hashes.length + ' warning entries from ' + result.date
}

if (import.meta.main) {
  const build = process.argv.includes('--build')
    ? () => {
        if (!process.env.npm_execpath) throw Error('Start the updater using npm run update:lists')
        for (const task of ['test', 'build', 'test:browser']) {
          execFileSync(process.execPath, [process.env.npm_execpath, 'run', task], {
            stdio: 'inherit',
            windowsHide: true,
          })
        }
      }
    : undefined
  console.log(await refresh({ build, rollback: process.argv.includes('--rollback') }))
}
