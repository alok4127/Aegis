import { parse } from 'tldts'
import { pageDecision } from './pageRisk.ts'
import { suspiciousStructure } from './urlRisk.ts'
import { signals, type Kind, type Signal, type Report } from './signals.ts'
import { listed, feedStatus, waitForLists } from './reputation.ts'
import { inspectHeaders } from './identity.ts'

export const limit = 10000
const hidden = /[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g
const brands: Record<string, string[]> = {
  paypal: ['paypal.com', 'paypal.me'],
  microsoft: ['microsoft.com', 'microsoftonline.com', 'microsoft.net'],
  google: ['google.com', 'google.co.in', 'google.co.uk', 'googleapis.com', 'googleusercontent.com'],
  apple: ['apple.com', 'apple.co', 'icloud.com'],
  amazon: ['amazon.com', 'amazon.in', 'amazon.co.uk', 'amazon.de', 'amazonaws.com'],
  netflix: ['netflix.com'],
  facebook: ['facebook.com'],
  instagram: ['instagram.com'],
  whatsapp: ['whatsapp.com', 'whatsapp.net'],
  hdfcbank: ['hdfcbank.com', 'hdfc.bank.in'],
  hdfc: ['hdfcbank.com', 'hdfc.bank.in'],
  icici: ['icicibank.com', 'icici.bank.in'],
  npci: ['npci.org.in'],
  icicibank: ['icicibank.com', 'icici.bank.in'],
  sbi: ['sbi.co.in', 'onlinesbi.sbi', 'sbi.bank.in', 'sbi.bank'],
}
const shorteners = new Set(
  'bit.ly t.co tinyurl.com rb.gy cutt.ly goo.gl ow.ly is.gd shorturl.at tiny.cc buff.ly rebrand.ly bitly.com lnkd.in'.split(
    ' ',
  ),
)

function website(raw: string) {
  if (
    !raw ||
    /[\s\\]/.test(raw) ||
    (/^[a-z][\w+.-]*:/i.test(raw) &&
      !/^https?:\/\//i.test(raw) &&
      !/^[\w.-]+\.\w+:\d+(?:\/|$)/.test(raw))
  )
    return
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : 'https://' + raw)
    const host = url.hostname.replace(/\.$/, '')
    if (host.length > 253 || host.split('.').some((x) => !x || x.length > 63 || /^-|-$/.test(x))) return
    const info = parse(host, { allowPrivateDomains: true })
    if (
      !info.isIp &&
      (!info.domain || !/^[a-z\d.-]+$/i.test(host) || !/[a-z]{2,}$|\.xn--[\w-]+$/i.test(host))
    )
      return
    return { url, host, info, raw }
  } catch {
    return
  }
}
type Site = NonNullable<ReturnType<typeof website>>
export function certificateHost(input: string) {
  const site = website(input.trim())
  if (!site || site.url.username || site.url.password) return ''
  return site.host.replace(/^\[|\]$/g, '')
}
export type Destination = {
  domain: string
  source: 'Address' | 'Embedded' | 'Sender'
  listed: boolean | null
  warnings: Signal[]
  reference?: string
}

// Decode only text already in the submitted URL. Never contact a destination.
function decodeLocal(value: string) {
  for (let pass = 0; pass < 3; pass++) {
    const decoded = value.replace(/%([2-7][0-9a-f])/gi, (_, hex) =>
      String.fromCharCode(parseInt(hex, 16)),
    )
    if (decoded === value) break
    value = decoded
  }
  return value
}

// Only consider a self-contained pitch in the final path segment. Never combine
// unrelated folders, query values, fragments or text from another destination.
function offersIncentive(pathname: string) {
  const slug = pathname.split('/').filter(Boolean).at(-1)
  if (!slug) return false
  const phrase = decodeLocal(slug)
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .replace(/[-_+ ]+/g, ' ')
    .trim()
  // A promotion alone is weak evidence. Require both a manipulative qualifier
  // and a benefit, optionally introduced by a call to action.
  return /^(?:(?:claim|unlock|redeem|get|collect) (?:your )?)?(?:secret|hidden|confidential|guaranteed) (?:cash )?(?:offers?|prizes?|rewards?|gifts?|bonus|bonuses|payouts?|refunds?|returns?|profits?|winnings)$/.test(
    phrase,
  )
}

function embedded({ url }: Site) {
  const value = decodeLocal(url.pathname + url.search + url.hash)
  const nested: Site[] = []
  for (const m of value.matchAll(/https?:\/\/|[?&=#]\/\//gi)) {
    const raw = value.slice(m.index).split(/[\s"'<>\\&#]/, 1)[0]
    const candidate = /^http/i.test(m[0])
      ? raw
      : 'https:' + value.slice(m.index + 1).split(/[\s"'<>\\&#]/, 1)[0]
    const next = website(candidate)
    if (next) nested.push(next)
    if (nested.length === 21) break
  }
  return nested
}
function senderHeader(body: string, key: 'from' | 'reply-to') {
  const line = body.match(new RegExp('^' + key + ':[ \\t]*([^\\r\\n]+)', 'im'))?.[1]
  if (!line) return
  const address = line.match(/<([^<>\s]+)>\s*$/)?.[1] ?? line
  const host = address.match(/@([\p{L}\p{N}.-]+)/u)?.[1]
  return host ? website(host) : undefined
}
function checkSite({ url, host, info, raw }: Site, add: (id: Signal) => void) {
  if (url.username || url.password) add('disguise')
  if (info.isIp) add('numeric')
  if (offersIncentive(url.pathname)) add('incentive')
  if (/^http:\/\//i.test(raw)) add('http')
  if (host.includes('xn--')) add('unicode')
  if (shorteners.has(host.replace(/^www\./, ''))) add('short')
  if (/https?(?::|%3a)(?:\/|%2f){2}/i.test(url.search + url.pathname + url.hash)) add('redirect')
  const base = info.domainWithoutSuffix || ''
  const normalize = (s: string) =>
    s
      .replaceAll('0', 'o')
      .replaceAll('1', 'l')
      .replaceAll('3', 'e')
      .replaceAll('5', 's')
      .replaceAll('4', 'a')
  for (const [name, domains] of Object.entries(brands)) {
    if (domains.some((d) => host === d || host.endsWith('.' + d))) continue
    const parts = normalize(host).split(/[.-]/)
    const compact = normalize(base.replaceAll('-', ''))
    if (
      parts.includes(name) ||
      compact === name ||
      (name.length > 3 &&
        (compact.replaceAll('i', 'l') === name.replaceAll('i', 'l') ||
          (compact.includes(name) &&
            /secure|account|support|verify|login|pay|update|service|bank|kyc/.test(
              compact.replace(name, ''),
            ))))
    )
      add('impersonation')
  }
  if (
    /(?:login|bank|secure|password|verify|kyc|update|account|payment|signin|support|wallet|auth).*?(?:login|bank|secure|password|verify|kyc|update|account|payment|signin|support|wallet|auth)/.test(
      base,
    )
  )
    add('lure')
}
function checkLanguage(body: string, add: (id: Signal) => void) {
  const text = body.toLowerCase().replace(/[’]/g, "'").replace(/\s+/g, ' ')
  for (const line of text.split(/[.!?।]/)) {
    const privateInfo =
      /(?:otp|pin|password|ওটিপি|পিন|পাসওয়ার্ড|ओटीपी|पिन|पासवर्ड|ઓટીપી|પિન|પાસવર્ડ|ஓடிபி|கடவுச்சொல்|ఓటీపీ|పాస్‌వర్డ్|ఓటిపి)/
    const share =
      /(?:পাঠান|বলুন|শেয়ার করুন|सांगा|पाठवा|શેર કરો|મોકલો|જણાવો|அனுப்புங்கள்|சொல்லுங்கள்|பகிரவும்|పంపండి|చెప్పండి)/
    const negated = /(?:করবেন না|পাঠাবেন না|বলবেন না|नका|नको|નહીં|નથી|ના મોકલ|வேண்டாம்|கூடாது|వద్దు|కండి)/
    if (!negated.test(line) && share.test(line)) {
      if (privateInfo.test(line)) add('credentials')
      if (/(?:টাকা|पैसे|रक्कम|પૈસા|રૂપિયા|பணம்|பணத்தை|డబ్బు|డబ్బులు)/.test(line)) add('payment')
    }
    if (/(?:এখনই|তাড়াতাড়ি|लगेच|तात्काळ|તાત્કાલિક|હમણાં|உடனே|వెంటనే)/.test(line)) add('pressure')
  }
  if (
    /\b(?:new|updated|changed|revised|different) (?:bank |beneficiary |wire |payment )?(?:account (?:details|number)|banking details|payment details|routing number|wire instructions|payment instructions|iban)\b/.test(
      text,
    ) &&
    /\b(?:invoice|vendor|supplier|remit|payroll|payment|transfer|wire|pay)\b/.test(text) &&
    !/\b(?:ignore|never|do not|don't|beware)\b/.test(text)
  )
    add('beneficiary')
  if (
    /(?:digital arrest|डिजिटल अरेस्ट|qr (?:code )?.{0,28}(?:receive|refund|पाने)|scan .{0,16}qr.{0,22}(?:credit|paise|payment|money)|accept .{0,12}collect request|upi pin.{0,20}receive)/i.test(
      text,
    )
  )
    add('regional')
  if (
    /(?:ओटीपी|पासवर्ड|पिन|otp|upi pin).{0,18}(?:बताओ|बताएं|भेजें|भेजो|बताइए|batao|bhej|share karo|bataiye)/i.test(
      text,
    ) &&
    !/(?:मत|नहीं|mat|nahi) (?:बत|भेज|bhej|bata|share)/i.test(text)
  )
    add('credentials')
  if (/(?:पैसे|रुपये|रुपए|paise|paisa|rupaye).{0,18}(?:भेज|ट्रांसफर|bhej|transfer|de do)/.test(text))
    add('payment')
  if (/(?:जल्दी|तुरंत|अभी|बंद हो जाएगा|jaldi|abhi karo|band ho jayega)/.test(text)) add('pressure')
  if (
    /(?:किसी को मत बताना|किसी को नहीं बताना|kisi ko (?:mat|nahi) bata)/.test(text) &&
    !/(?:ओटीपी|otp|pin|पिन) किसी को मत बताना/.test(text)
  )
    add('secrecy')
  if (
    /(?:send|share|leak|post|publish).{0,32}(?:intimate|private photos?|nudes?|your pictures|your video)|blackmail/.test(
      text,
    )
  )
    add('intimacy')
  if (
    /(?:can't|cannot|won't|never|refuse to) (?:do a |take a |make a )?(?:video call|meet in person)|(?:move|chat|talk) (?:this )?(?:over )?(?:to|on) (?:telegram|whatsapp)|off (?:this|the) platform/.test(
      text,
    )
  )
    add('isolation')
  if (
    body
      .split(/\r?\n/)
      .filter((line) =>
        /\b(?:pay|send money|immediately|urgent|transfer|asap|right now)\b|पैसे भेज/i.test(line),
      ).length >= 2
  )
    add('pressurePattern')
  if (
    /\b(?<!never |don't |do not )(?:(?:enable|allow|activate|turn on)\s+(?:all |the )?(?:macros?|active content)|(?:turn off|disable)\s+(?:your |the )?(?:antivirus|protected view|security software))\b/.test(
      text,
    )
  )
    add('macros')
  // Remove only the negated verb. A safety disclaimer can precede a real request.
  const requests = text.replace(
    /\b(?:do not|don't|never|won't|will not) (?:ask (?:you )?(?:to |for )?)?(?:share|send|give|tell|reveal|provide|disclose|request|ask|install|download|open|use|grant|pay|transfer)\b/g,
    '.',
  )
  if (
    /\b(?:tasks?|commissions?|earnings|withdraw(?:al)?|optimisation|optimization|part[ -]?time job)\b/.test(
      requests,
    ) &&
    /\b(?:recharge|top[ -]?up|refundable deposit|deposit (?:your|more|funds|money)|pay (?:a |the )?(?:fee|deposit)|unlock (?:the |your )?(?:balance|withdrawal|earnings))\b/.test(
      requests,
    )
  )
    add('taskFee')
  if (
    /\b(?:cover|front|advance|pay for)\s+(?:(?:my|the|our|this|your|a)\s+)?(?:ride|fare|train|ticket|rent|hotel|courier|delivery|shipping|postage|customs|insurance)\b/.test(
      requests,
    ) &&
    /\b(?:please|kindly|(?:can|will|could|would) you|pay you back|return it|cost|fee|charges?)\b/.test(
      requests,
    )
  )
    add('payment')
  if (
    /(?:ओटीपी|ओ टी पी|पिन|पासवर्ड).{0,18}(?:साझा करें|शेयर करें|दर्ज करें|बतायें)|(?:otp|pin|password).{0,18}(?:share kijiye|bata do|bta do|bhej do|daal do)/i.test(
      text,
    ) &&
    !/(?:मत|नहीं|mat|nahi) (?:शेयर|साझा|दर्ज|share|bata|bta|bhej|daal)/.test(text)
  )
    add('credentials')
  if (
    /(?:डिजिटल गिरफ्तारी|क्यूआर.{0,22}(?:रिफंड|प्राप्त)|(?:रिफंड|पैसे पाने).{0,28}(?:स्कैन|क्यूआर)|(?:refund|paise lene).{0,30}(?:qr scan|scan karo)|(?:kyc|केवाईसी).{0,30}(?:ब्लॉक|बंद हो|block ho|band ho))/.test(
      text,
    )
  )
    add('regional')
  if (
    /\b(?:send|share|enter|confirm|verify|provide|tell|give|reply|need|type|forward|submit|what's|what is|read|text|give me|asking for)\b[^.!?]{0,56}\b(?:otp|o[ .-]t[ .-]p|pass[ -]?word|passcode|(?:upi )?pin|cvv|card (?:number|details)|bank details|recovery phrase|seed phrase|verification code|one[ -]?time (?:code|passcode)|security code|login code|code (?:i|you|we))\b/.test(
      requests,
    ) ||
    /\b(?:send|forward|read|share|tell|give|reply|text|enter|provide)\b[^.!?]{0,44}\b(?:[4-8]|four|five|six|seven|eight)[ -]digit (?:code|passcode|pin)\b/.test(
      requests,
    ) ||
    /\b(?:otp|password|pin|verification code)\b[^.!?]{0,18}\b(?:required|needed|please|to me)\b/.test(
      requests,
    )
  )
    add('credentials')
  if (
    /\b(?:install|download|open|use)\b.{0,42}\b(?:anydesk|teamviewer|remote desktop|rustdesk|quicksupport)\b|\b(?:share your screen|grant remote access)\b/.test(
      requests,
    )
  )
    add('access')
  if (
    /\b(?:keep (?:this|it|our \w+) (?:a )?(?:secret|private|confidential|between us)|between (?:you and me|us)|(?:don't|do not|never) (?:tell|inform|contact|call|mention|discuss|talk to|speak to)|tell no one|strictly confidential)\b/.test(
      text.replace(
        /\b(?:don't|do not|never) tell (?:anyone|anybody|others|a caller) (?:your |the )?(?:otp|password|pin|verification code)\b/g,
        '',
      ),
    )
  )
    add('secrecy')
  if (
    /\b(?:send|transfer|wire|lend|pay|deposit|buy|purchase|need|paying|make|requesting|remit)\b.{0,40}(?:[$₹€£]|\b(?:\d+|rs\.?|inr|rupees|cash|funds|money|amount|payment|fee|tax|deposit|bitcoin|crypto|gift cards?|usdt|via upi|to (?:my|this) account)\b)|\b(?:processing|delivery|customs|registration|activation|release|advance|refundable|small|shipping) fee\b/.test(
      requests.replace(/\b[4-8][ -]digit (?:code|passcode|pin)\b/g, 'code'),
    )
  )
    add('payment')
  if (
    /\b(?:gift card(?:s| codes?)?|bitcoin|crypto(?:currency)?|usdt)\b/.test(requests) &&
    /\b(?:send|buy|purchase|transfer|deposit|pay|invest|codes?|redeem)\b/.test(requests)
  )
    add('unusual')
  if (
    /\b(?:you(?:'ve| have)? (?:won|been selected|are selected)|lottery winner|claim (?:your|a|the) (?:free |cash )?(?:prize|reward|gift|bonus|refund|winnings)|guaranteed (?:profit|income|returns?)|double your money|earn .{1,14}(?:daily|per day))\b/.test(
      text,
    )
  )
    add('prize')
  if (
    /\b(?:my (?:new|temporary|other) (?:phone |mobile )?(?:number|sim)|(?:lost|broke) my phone|my phone (?:broke|is broken|was stolen)|changed my number)\b/.test(
      text,
    )
  )
    add('newNumber')
  if (
    /\b(?:urgent(?:ly)?|immediate(?:ly)?|asap|right now|act now|final (?:warning|notice)|last chance|within (?:the next )?\d+ (?:min\w*|hours?|hrs?)|(?:will be|is|has been|gets?) (?:blocked|frozen|suspended|deactivated|closed|locked|disabled|terminated)|avoid (?:suspension|arrest|closure|deactivation)|arrest warrant|legal action|or else|leak your|expires? today)\b/.test(
      text,
    )
  )
    add('pressure')
  if (
    /\b(?:verify|confirm|unlock|reactivate|restore|update|validate|secure|recover|suspend|complete|reset)\b.{0,34}\b(?:account|identity|details|kyc|wallet|password|banking|payment method|card|billing|address)\b|\b(?:log ?in|sign ?in) (?:here|now|to|at)|\bkyc (?:update|expired|pending)\b/.test(
      text,
    )
  )
    add('account')
}

export async function analyze(
  kind: Kind,
  input: string,
  lookup = listed,
  context: {
    expected?: string
    sender?: string
    model?: boolean
    pageSource?: string
    onPage?: (checked: boolean) => void
    onReview?: (items: Destination[]) => void
  } = {},
): Promise<Report> {
  const media = ['Image', 'Voice', 'Video'].includes(kind)
  if (!input.trim() && !media && !context.sender) throw Error('Enter something to check first.')
  if (input.length > limit) throw Error('Shorten the text to 10,000 characters or fewer.')
  const found = new Set<Signal>()
  const add = (s: Signal) => found.add(s)
  if (context.model) add('classifier')
  const original = input.trim().normalize('NFKC')
  const body = original
    .replace(hidden, '')
    .replace(/hxxp(s?):\/\//gi, 'http$1://')
    .replace(/\[\.\]|\(\.\)/g, '.')
  if (original !== body) add('obscured')
  if (/\bupi:\/\/pay\?/i.test(body)) add('upi')
  const sites: Site[] = []
  const senders: Site[] = []
  let partial = false
  if (kind === 'Link') {
    const site = website(body)
    if (!site) throw Error('Enter one website address, such as example.com or https://example.com.')
    sites.push(site)
  } else {
    checkLanguage(body, add)
    if (kind === 'Email') {
      const headers = inspectHeaders(body)
      if (headers.duplicate) add('multipleSenders')
      if (headers.failures.length) add('authentication')
      const from = senderHeader(headers.block, 'from'),
        reply = senderHeader(headers.block, 'reply-to')
      if (from) senders.push(from)
      if (reply) senders.push(reply)
      if (from && reply && from.info.domain !== reply.info.domain) add('headers')
    }
    // Skip email addresses. Parse explicit URLs and plausible bare domains without visiting them.
    for (const match of body.matchAll(
      /https?:\/\/[^\s<>"']+|(?<![\p{L}\p{N}_.@-])(?:[\p{L}\d-]+\.)+[\p{L}]{2,63}(?::\d+)?(?:[/?#][^\s<>"']*)?/giu,
    )) {
      const site = website(match[0].replace(/[).,;:!?\]}]+$/, ''))
      if (!site) {
        partial = true
        continue
      }
      if (sites.length === 20) {
        partial = true
        break
      }
      sites.push(site)
    }
    if (sites.length && found.size) add('link')
  }
  let reference: string | undefined
  const sender = context.sender?.trim()
  if (context.expected?.trim() || sender) {
    const expectedSite = website(context.expected?.trim() ?? '')
    if (!expectedSite?.info.domain || expectedSite.url.username || expectedSite.url.password)
      throw Error('Provide an independently known website domain, such as example.org.')
    reference = expectedSite.info.domain
    if (sender) {
      const address = sender.match(/^[^@\s/:]+@([^@\s/:]+)$/)?.[1] ?? sender
      const observed = website(address)
      if (
        !observed?.info.domain ||
        observed.url.username ||
        observed.url.password ||
        address.includes('@')
      )
        throw Error('Provide one sender address or website.')
      if (!senders.some((s) => s.host === observed.host)) senders.push(observed)
    }
    if (!senders.length && !sites.length)
      throw Error(
        kind === 'Message'
          ? 'Include a link to compare or clear the reference domain.'
          : 'Include a sender or link to compare, or clear the reference domain.',
      )
  }
  if (sites.length || senders.length) await waitForLists()
  let feed = feedStatus()
  const targets: { site: Site; source: Destination['source'] }[] = sites.map((site) => ({
    site,
    source: 'Address',
  }))
  const urls = new Set(sites.map((s) => s.url.href))
  for (const site of sites) {
    for (const next of embedded(site)) {
      add('redirect')
      if (urls.has(next.url.href)) continue
      if (targets.length >= 20) {
        partial = true
        break
      }
      urls.add(next.url.href)
      targets.push({ site: next, source: 'Embedded' })
    }
  }
  for (const site of senders) targets.push({ site, source: 'Sender' })
  const review: Destination[] = targets.map(({ site, source }) => {
    const warnings = new Set<Signal>()
    if (reference && reference !== site.info.domain) {
      const reason =
        source === 'Sender' || (kind === 'Link' && source === 'Address')
          ? 'mismatch'
          : 'destinationMismatch'
      add(reason)
    }
    checkSite(site, (s) => {
      warnings.add(s)
      add(s)
    })
    return {
      domain: site.info.domain || site.host,
      source,
      warnings: [...warnings],
      listed: null,
      reference,
    }
  })
  if (feed === 'available') {
    const results = new Map<string, boolean | null>()
    await Promise.all(
      [...new Set(targets.map((t) => t.site.host))].map(async (host) => {
        try {
          results.set(host, await lookup(host))
        } catch {
          results.set(host, null)
          feed = 'unavailable'
        }
      }),
    )
    targets.forEach(({ site }, i) => {
      review[i].listed = results.get(site.host) ?? null
      if (review[i].listed) add('listed')
    })
  }
  const page = kind === 'Link' && context.pageSource?.trim()
    ? pageDecision(sites[0].url, context.pageSource)
    : null
  context.onPage?.(page !== null)
  // Preserve rule and list warnings. For the primary address with usable HTML,
  // score URL and page evidence jointly, never as independent votes.
  if ([...found].reduce((sum, id) => sum + signals[id][0], 0) < 3) {
    targets.forEach(({ site, source }, i) => {
      if (source === 'Sender' || site.info.isIp) return
      if (i === 0 && page !== null) {
        if (page) {
          review[i].warnings.push('pagePattern')
          add('pagePattern')
        }
        return
      }
      if (
        suspiciousStructure(
          site.url,
          site.info.domainWithoutSuffix ?? '',
          site.info.subdomain ?? '',
          Boolean(site.info.isIcann || site.info.isPrivate),
        )
      ) {
        review[i].warnings.push('urlPattern')
        add('urlPattern')
      }
    })
  }
  context.onReview?.(review)
  const reasons = [...found].sort((a, b) => signals[b][0] - signals[a][0])
  const isolated = reasons.length === 1 && reasons[0] === 'isolation'
  const sharedCost =
    reasons.length === 1 &&
    reasons[0] === 'payment' &&
    /\b(?:split (?:the |our )?(?:\w+ )?bill|our split|your (?:share|half) of|for (?:our |the )?(?:lunch|dinner|groceries))\b/i.test(
      body,
    )
  const score = isolated || sharedCost ? 2 : reasons.reduce((total, s) => total + signals[s][0], 0)
  const words = body.match(/[a-z]{2,}/gi)?.length ?? 0
  const level =
    score >= 6
      ? 'high'
      : score >= 3
        ? 'suspicious'
        : media || kind === 'Interaction'
          ? 'verify'
          : !targets.length && words < 2 && !score
            ? 'unknown'
            : score || targets.length || partial || words < 5
              ? 'verify'
              : 'low'
  return { kind, level, reasons, links: targets.length, partial, feed, date: Date.now() }
}
