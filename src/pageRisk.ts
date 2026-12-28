import { parse } from 'tldts'
import pageModel from './pageModel.json' with { type: 'json' }
import structure from './urlModel.json' with { type: 'json' }
import { urlFeatures } from './urlFeatures.ts'
import { lexicalMargin, score } from './urlRisk.ts'
import { pageFeatures } from './pageFeatures.ts'

// The page and URL scores are correlated. Make one decision, not two votes.
export function pageDecision(url: URL, page: string | number[]) {
  const info = parse(url.hostname.replace(/\.$/, ''), { allowPrivateDomains: true })
  if (!info.domain || !(info.isIcann || info.isPrivate)) return null
  const features = typeof page === 'string' ? pageFeatures(page, info.domain, pageModel.terms) : page
  if (!features) return null
  const values = urlFeatures(
    url,
    info.domainWithoutSuffix || '',
    info.subdomain || '',
    structure.weights,
  )
  const [wordScore, ...counts] = features
  const combined = [...counts, ...values]
  if (combined.length !== pageModel.width || !combined.every(Number.isFinite)) return null
  const address = Math.max(-6, Math.min(6, lexicalMargin(url, values)))
  return (
    score(pageModel, combined) + pageModel.scale * wordScore + pageModel.weight * address >
    pageModel.cutoff
  )
}
