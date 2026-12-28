// Self-contained for Guard's isolated world. Return counts only. Treat saved
// HTML as bounded text, never as a document with executable or loadable resources.
export function pageFeatures(
  source: string | null,
  domain: string,
  coefficients = '',
  exportTokens = false,
) {
  const cap = 262144
  const live = source === null
  if (source === null) {
    if (location.hostname !== domain && !location.hostname.endsWith('.' + domain)) return null
    // Inspect only markup and public copy. Never read field values, scripts,
    // editable regions, embedded documents, browser storage or cookies.
    const walker = document.createTreeWalker(document.documentElement, 5, {
      acceptNode(n) {
        if (
          n instanceof HTMLElement &&
          (n.isContentEditable || /^(TEXTAREA|SELECT|OPTION|TEMPLATE|NOSCRIPT)$/.test(n.tagName))
        )
          return NodeFilter.FILTER_REJECT
        if (n.nodeType === 3 && /^(SCRIPT|STYLE)$/.test(n.parentElement?.tagName || ''))
          return NodeFilter.FILTER_REJECT
        return NodeFilter.FILTER_ACCEPT
      },
    })
    source = '<html>'
    for (let i = 0; i < 15000 && source.length < cap; i++) {
      const node = walker.nextNode()
      if (!node) break
      if (node instanceof Element) {
        source += '<' + node.localName
        for (const key of [
          'action',
          'type',
          'href',
          'src',
          'rel',
          'method',
          'autocomplete',
          'name',
          'http-equiv',
        ]) {
          const value = node.getAttribute(key)
          if (value) source += ' ' + key + '="' + value.slice(0, 1024).replace(/[<>"]/g, ' ') + '"'
        }
        source += '>'
      } else source += (node.nodeValue || '').slice(0, cap).replace(/[<>]/g, ' ')
    }
  }
  const html = source.slice(0, cap).toLowerCase()
  const tags =
    'html head body title meta link script style form input label button a img div span p h1 h2 h3 ul li table tr td br iframe svg section footer header nav main article select option textarea video noscript font strong b center'.split(
      ' ',
    )
  const counts = new Map<string, number>()
  const bins = new Set<number>()
  function bucket(word: string, seed: number) {
    let h = seed
    for (let i = 0; i < word.length; i++) h = Math.imul(h ^ word.charCodeAt(i), 16777619)
    const k = (h ^ (h >>> 16)) & 131071
    bins.add(k)
    return h
  }
  let previous = 0
  let n = 0,
    title = '',
    text = '',
    skip = '',
    last = '',
    prev = 0
  let inputs = 0,
    passwords = 0,
    hidden = 0,
    emails = 0,
    submits = 0,
    post = 0,
    externalForm = 0,
    refresh = 0,
    canonical = 0
  let internal = 0,
    external = 0,
    relative = 0,
    blank = 0,
    images = 0,
    inline = 0,
    action = 0,
    own = 0,
    script = 0
  const hosts = new Set<string>(),
    links = new Set<string>(),
    words = new Set<string>()
  const markup = /<[^<>]*>/g
  for (const token of html.matchAll(markup)) {
    if (++n > 15000) break
    const tag = token[0]
    if (!skip && token.index > prev) {
      const chunk = html.slice(prev, token.index)
      if (last === 'title') title = chunk.trim()
      text += ' ' + chunk
    }
    prev = token.index + tag.length
    const name = /^<\/?([a-z0-9-]+)/.exec(tag)?.[1] || ''
    const closing = tag[1] === '/'
    if (skip) {
      if (closing && name === skip) skip = ''
      continue
    }
    last = closing ? '' : name
    if (closing || !name) continue
    if ((name === 'script' || name === 'style' || name === 'textarea' || name === 'noscript') && !live)
      skip = name
    if (n <= 1000) {
      bucket(name, previous + 311)
      previous = bucket(name, 23)
    }
    counts.set(name, (counts.get(name) || 0) + 1)
    if (!/^(input|form|a|meta|link|img|script|iframe|button)$/.test(name)) continue
    const attr = new Map<string, string>()
    for (const m of tag.matchAll(/\s([a-z-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)) {
      if (!attr.has(m[1])) attr.set(m[1], (m[2] ?? m[3] ?? m[4]).slice(0, 1024))
    }
    const type = attr.get('type')
    if (name === 'input') {
      if (type === 'password') passwords++
      if (type === 'hidden') hidden++
      else inputs++
      if (type === 'email' || attr.get('autocomplete') === 'username') emails++
    }
    if (type === 'submit') submits++
    if (name === 'form' && attr.get('method') === 'post') post++
    if (name === 'meta' && attr.get('http-equiv') === 'refresh') refresh++
    if (name === 'link' && attr.get('rel') === 'canonical') canonical++
    const ref = (attr.get('action') || attr.get('href') || attr.get('src') || '').trim()
    if (name === 'form' && ref) action++
    if (name === 'a') {
      // Count non-navigating anchors. No destination is loaded or rendered.
      if (!ref || ref.startsWith('#') || ref.startsWith('javascript:') || ref.startsWith('vbscript:'))
        blank++
      else links.add(ref)
    }
    if (!ref) continue
    if (ref.startsWith('data:')) {
      inline++
      continue
    }
    if (!/^(https?:)?\/\//.test(ref)) {
      if (name === 'a') relative++
      continue
    }
    try {
      const host = new URL(ref, 'https://invalid.invalid').hostname.replace(/\.$/, '')
      if (host === domain || host.endsWith('.' + domain)) {
        own++
        if (name === 'a') internal++
      } else {
        hosts.add(host)
        if (name === 'a') external++
        if (name === 'form') externalForm++
        if (name === 'img') images++
        if (name === 'script') script++
      }
    } catch {
      /* malformed reference */
    }
  }
  if (
    !counts.size ||
    !(
      counts.has('html') ||
      counts.has('body') ||
      counts.has('form') ||
      counts.has('input') ||
      counts.has('title')
    )
  )
    return null
  const plain = text.replace(/\s+/g, ' ').trim()
  const terms = plain.match(/[\p{L}\p{N}]+/gu) || []
  for (const w of terms) words.add(w)
  let lastWord = 0
  for (let i = 0; i < Math.min(terms.length, 550); i++) {
    const term = terms[i].slice(0, 36).replace(/\d+/g, '0')
    if (i > 0) bucket(term, lastWord)
    lastWord = bucket(term, 17)
  }
  for (const term of title.split(/\s+/).slice(0, 20)) bucket(term.slice(0, 36), 71)
  if (exportTokens) return [...bins]
  let evidence = 0
  if (coefficients) {
    coefficients = atob(coefficients)
    if (coefficients.length !== 131072) throw Error('Invalid page weights')
    for (const k of bins) evidence += (coefficients.charCodeAt(k) << 24) >> 24
    evidence /= 32 * Math.sqrt(Math.max(1, bins.size))
  }
  const base = domain.split('.')[0]
  const frequency = (pattern: RegExp) => plain.match(pattern)?.length || 0
  const anchors = counts.get('a') || 1
  return [
    evidence,
    ...tags.map((t) => counts.get(t) || 0),
    counts.size,
    inputs,
    passwords,
    hidden,
    emails,
    submits,
    post,
    externalForm,
    refresh,
    canonical,
    internal,
    external,
    relative,
    blank,
    images,
    inline,
    action,
    own,
    script,
    hosts.size,
    links.size,
    blank / anchors,
    external / anchors,
    internal / anchors,
    links.size / anchors,
    plain.length,
    title.length,
    terms.length,
    words.size,
    words.size / (terms.length || 1),
    +title.includes(base),
    +plain.includes(base),
    +plain.includes(domain),
    frequency(/sign[ -]?in|log[ -]?in|password|passcode|account|contraseña|connexion|anmelden|senha/g),
    frequency(/verif|confirm|secur|suspend|unusual|recover|unlock|expir|validat|urgent|immediat/g),
    frequency(/payment|wallet|credit|debit|billing|invoice|bank|card number|seed phrase/g),
    frequency(/email|e-mail|phone|username|continue|submit|access|download|support/g),
    frequency(/privacy|copyright|terms|policy|cookies|contact|about|©/g),
  ]
}
