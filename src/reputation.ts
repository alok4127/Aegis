import feed from './feed.json' with { type: 'json' }
import { getDomain } from 'tldts'
import {loadIndex,type Packed} from './domainIndex.ts'

const packed=(feed as typeof feed & {packed?:Packed}).packed
type Index=Pick<Set<string>,'size'|'has'>
let known:Index = new Set<string>(feed.hashes)
let pending:Promise<void>|undefined
export let loading=!!packed
export function prepareLists(){
  return pending ??= (async()=>{
    try{
      await restoreSnapshot()
      if(packed && !override) {
        const index=await loadIndex(packed)
        if(!override){known=index;feedCount=index.size}
      }
    }catch{/* An unavailable list is reported separately from a negative match. */}
    finally{loading=false;window.dispatchEvent(new Event('aegis-lists'))}
  })()
}
export async function waitForLists(){await pending}
export let feedDate = feed.date
export let feedCount = known.size
export let currentSources = feed.sources
export const useLocalUpdates = () =>
  typeof location !== 'undefined' &&
  location.protocol === 'http:' &&
  location.hostname === '127.0.0.1' &&
  'caches' in globalThis
export function validateSnapshot(value: typeof feed) {
  const now = Date.now()
  if (
    !value ||
    !Array.isArray(value.hashes) ||
    value.hashes.length < 1000 ||
    value.hashes.length > 1000000 ||
    !value.hashes.every(
      (x, i) =>
        typeof x === 'string' && /^[a-zA-Z0-9+/]{16}$/.test(x) && (!i || x > value.hashes[i - 1]),
    ) ||
    !Array.isArray(value.sources) ||
    value.sources.length !== feed.sources.length
  )
    throw Error('Invalid list format.')
  for (const base of feed.sources) {
    const next = value.sources.find((s) => s.name === base.name)
    if (
      !next ||
      !Number.isSafeInteger(next.count) ||
      next.count < base.count * 0.5 ||
      next.count > base.count * 2 ||
      !Number.isFinite(Date.parse(next.date)) ||
      next.date < base.date ||
      Date.parse(next.date) > now + 3600000 ||
      Date.parse(next.date) < now - 604800000
    )
      throw Error('List size or date changed unexpectedly. Use the reviewed project updater.')
  }
  if (
    value.date !== value.sources.map((s) => s.date).sort()[0] ||
    value.hashes.length < Math.max(...value.sources.map((s) => s.count)) ||
    value.hashes.length > value.sources.reduce((sum, s) => sum + s.count, 0)
  )
    throw Error('Inconsistent list metadata.')
  return value
}
export const listCache = 'aegis-reviewed-lists-v1'
export const listKey = '/aegis-local-snapshot'
export let override = false
export async function applySnapshot(value: typeof feed | null, persist = true) {
  const next = value ? validateSnapshot(value) : feed
  if (
    value &&
    currentSources.some((base) => value.sources.some((s) => s.name === base.name && s.date < base.date))
  )
    throw Error('The update is older than your current list.')
  const index = !value && packed ? await loadIndex(packed) : new Set(next.hashes)
  if (persist) {
    const cache = await caches.open(listCache)
    if (value) await cache.put(listKey, Response.json(value))
    else await cache.delete(listKey)
  }
  known = index
  feedDate = next.date
  feedCount = known.size
  currentSources = next.sources
  override = !!value
  window.dispatchEvent(new Event('aegis-lists'))
}
export async function restoreSnapshot() {
  if (!useLocalUpdates()) return
  try {
    const cached = await caches.match(listKey, { cacheName: listCache })
    if (cached) await applySnapshot(await cached.json(), false)
  } catch {
    /* Continue with the bundled lists. */
  }
}
export function feedStatus(now = Date.now()): 'available' | 'expired' | 'unavailable' {
  if (!feedDate || !known.size || !globalThis.crypto?.subtle) return 'unavailable'
  const age = now - Date.parse(feedDate)
  return age >= -3600000 && age < 7 * 86400000 ? 'available' : 'expired'
}

export async function listed(host: string, hashes = known) {
  const domain = getDomain(host, { allowPrivateDomains: true })
  if (!domain) return false
  const candidates = [host]
  while (host !== domain && host.includes('.')) {
    host = host.slice(host.indexOf('.') + 1)
    candidates.push(host)
  }
  for (const name of candidates) {
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(name))
    const key = btoa(String.fromCharCode(...new Uint8Array(bytes, 0, 12)))
    if (hashes.has(key)) return true
  }
  return false
}
