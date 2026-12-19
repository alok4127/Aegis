import type { Report } from './signals.ts'
const hex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
const bytes = (str: string) => Uint8Array.from(str.match(/../g)!, (s) => parseInt(s, 16))
const utf = new TextEncoder()
export const enabled =
  window.isSecureContext &&
  ['http:', 'https:'].includes(location.protocol) &&
  location.hostname !== 'android.aegis.invalid' &&
  !import.meta.env.DEV
export const generate = () => hex(crypto.getRandomValues(new Uint8Array(32)))
export async function derive(secret: string) {
  if (!/^[a-f0-9]{64}$/.test(secret)) throw Error('Enter the 64-character account key you saved.')
  const seed = await crypto.subtle.importKey('raw', bytes(secret), 'HKDF', false, [
    'deriveBits',
    'deriveKey',
  ])
  const params = (label: string) => ({
    name: 'HKDF',
    hash: 'SHA-256',
    salt: utf.encode('Aegis accounts 1'),
    info: utf.encode(label),
  })
  const auth = hex(new Uint8Array(await crypto.subtle.deriveBits(params('authentication'), seed, 256)))
  const key = await crypto.subtle.deriveKey(
    params('history'),
    seed,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
  return { auth, key }
}
export async function seal(rows: Report[], key: CryptoKey, id: string, rev: number) {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: utf.encode(id + '-' + rev) },
    key,
    utf.encode(JSON.stringify(rows)),
  )
  return hex(iv) + hex(new Uint8Array(encrypted))
}
export async function unseal(box: string, key: CryptoKey, id: string, rev: number) {
  try {
    const result = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: bytes(box.slice(0, 24)), additionalData: utf.encode(id + '-' + rev) },
      key,
      bytes(box.slice(24)),
    )
    return new TextDecoder().decode(result)
  } catch {
    throw Error('Unable to verify the encrypted copy. Your local history has not changed.')
  }
}
export function merge(local: Report[], remote: Report[]) {
  const rows = new Map<number, Report>()
  for (const r of [...local, ...remote]) {
    const old = rows.get(r.date)
    if (old && JSON.stringify(old) !== JSON.stringify(r))
      throw Error(
        'Two different checks have the same timestamp. Export both copies and resolve the conflict before syncing.',
      )
    rows.set(r.date, r)
  }
  return [...rows.values()].sort((a, b) => b.date - a.date)
}
export async function call<T>(action: string, auth: string, data: object = {}): Promise<T> {
  let response
  try {
    response = await fetch('/api/' + action, {
      method: 'POST',
      cache: 'no-store',
      credentials: 'omit',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      headers: { 'Content-Type': 'application/json', 'X-Aegis': '1', Authorization: 'Bearer ' + auth },
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(35000),
    })
  } catch {
    throw Error('Account server unavailable. Local checks are still available. Refresh before retrying.')
  }
  const payload = await response.json().catch(() => null)
  if (!response.ok || !payload)
    throw Error(payload?.error || 'Open the full app using Start Aegis.cmd to access accounts.')
  return payload as T
}
export const cards = {
  callback: 'If someone asks for money from a new number, call the number you saved earlier.',
  codes: 'Keep passwords, PINs and one-time codes private. Use the official app to check an alert.',
  payment: 'Check the recipient and amount in your payment app before you approve a transfer.',
  remote: 'Decline unexpected requests to share your screen or install remote support tools.',
  jobs: 'Pause if a job asks you to deposit money to unlock your earnings.',
}
export type Group = {
  owner: string
  work: boolean
  ownReport: { category: keyof typeof categories; expires: number } | null
  totals: { category: keyof typeof categories; total: number }[]
  members: string[]
  notices: { author: string; card: keyof typeof cards; expires: number }[]
}
export const categories = {
  impersonation: 'Impersonation',
  deposit: 'Deposit to unlock earnings',
  codes: 'Request for a private code',
  access: 'Remote access request',
  payment: 'Unexpected payment request',
}
export const channels = { call: 'Phone call', message: 'Message', email: 'Email', website: 'Website' }
export type Status = {
  mfa:boolean
  ticket?:string
  id: string
  group: Group | null
  rev: number
  saved: boolean
  billing: 'test' | 'live' | 'disabled'
  pattern: { category: keyof typeof categories; channel: keyof typeof channels; expires: number } | null
}
export type Plan = {
  mode: string
  amount: number
  currency: string
  period: string
  status: string
  cancelling: boolean
  customer: boolean
}
