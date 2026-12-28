// The same representation runs during fitting and in the offline client.
// Pool character sequences into a fixed-size table. Never retain input strings.
export const bins = 1 << 18
export function tokens(url: URL) {
  const host = url.hostname
    .replace(/\.$/, '')
    .replace(/^www\./, '')
    .toLowerCase()
  const path = url.pathname.toLowerCase()
  function channel(text: string, seed: number) {
    const ids = new Set<number>()
    const normalized = '^' + text.replace(/\d/g, '0') + '$'
    for (let i = 0; i < normalized.length; i++) {
      let value = seed
      for (let j = i; j < i + 5 && j < normalized.length; j++) {
        value = Math.imul(value ^ normalized.charCodeAt(j), 16777619)
        if (j - i >= 2) ids.add(((value ^ (value >>> 16)) & (bins / 2 - 1)) + (seed - 1) * (bins / 2))
      }
    }
    return Array.from(ids)
  }
  return [channel(host, 1), channel(path, 2), channel(host.replace(/\.[^.]+$/, ''), 1)]
}
export function lexicalFeatures(url: URL, weights: Int8Array) {
  return tokens(url).flatMap((keys) => {
    let total = 0,
      lo = 0,
      hi = 0,
      positive = 0
    for (const k of keys) {
      const v = weights[k]
      total += v
      if (v > 0) positive += v
      hi = Math.max(hi, v)
      lo = Math.min(lo, v)
    }
    return [total, total / Math.sqrt(keys.length || 1), lo, hi, positive]
  })
}
