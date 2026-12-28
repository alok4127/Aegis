// Numerical URL properties only. No network requests, site IDs or retained text.
// Lowercase letters, a common digit class and a separator class.
// Counts for adjacent symbols never encode a full word or address.
export const alphabet = 28
export function pairs(text: string) {
  const result: number[] = []
  let previous = 27
  for (const c of text.toLowerCase()) {
    const n = c.charCodeAt(0)
    const next = n >= 97 && n <= 122 ? n - 97 : n >= 48 && n <= 57 ? 26 : 27
    result.push(previous * alphabet + next)
    previous = next
  }
  return result
}

function profile(text: string, weights: number[]) {
  let sum = 0,
    min = 0,
    max = 0
  for (const index of pairs(text)) {
    const value = weights[index]
    sum += value
    min = Math.min(min, value)
    max = Math.max(max, value)
  }
  return [sum, sum / Math.max(1, text.length), min, max]
}

export function urlFeatures(url: URL, base: string, subdomain: string, weights: number[][]) {
  // Ignore transport, query, fragment and the optional www prefix. Their
  // presence varied by collection source and overpredicted ordinary links.
  const host = url.hostname.replace(/\.$/, '').replace(/^www\./, '')
  const labels = host.split('.')
  const path = url.pathname
  const parts = path.split('/').filter(Boolean)
  const count = (s: string, pattern: RegExp) => s.match(pattern)?.length ?? 0
  const digits = (s: string) => count(s, /[0-9]/g)
  const longest = (s: string, pattern: RegExp) =>
    (s.match(pattern) ?? []).reduce((n, run) => Math.max(n, run.length), 0)
  const entropy = (s: string) => {
    const counts = new Map<string, number>()
    for (const c of s) counts.set(c, (counts.get(c) ?? 0) + 1)
    let h = 0
    for (const n of counts.values()) h -= (n / s.length) * Math.log2(n / s.length)
    return h
  }
  const sub = subdomain.replace(/^www(?:\.|$)/, '')
  return [
    host.length,
    base.length,
    sub.length,
    labels.length,
    Math.max(...labels.map((l) => l.length)),
    digits(base),
    digits(sub),
    count(base, /-/g),
    count(sub, /-/g),
    longest(host, /[0-9]+/g),
    longest(base, /[b-df-hj-np-tv-z]+/g),
    count(host, /[a-z]\d|\d[a-z]/g),
    entropy(base),
    path.length,
    parts.length,
    parts.at(-1)?.length ?? 0,
    digits(path),
    count(path, /[A-Z]/g),
    count(path, /-/g),
    count(path, /_/g),
    count(path, /\./g),
    count(path, /%/g),
    longest(path, /[a-z]+/g),
    longest(path, /[a-zA-Z0-9]+/g),
    longest(path, /[0-9]+/g),
    entropy(path),
    ...profile(base, weights[0]),
    ...profile(sub, weights[1]),
    ...profile(path, weights[2]),
  ]
}
