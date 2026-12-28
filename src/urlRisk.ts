import model from './urlModel.json' with { type: 'json' }
import enhanced from './urlLexical.json' with { type: 'json' }
import { urlFeatures } from './urlFeatures.ts'
import { bins, lexicalFeatures } from './lexical.ts'

const coefficients = Int8Array.from(atob(enhanced.lexical), (c) => c.charCodeAt(0))
if (coefficients.length !== bins) throw Error('Invalid URL feature table')
// Each non-leaf holds a feature index, threshold and two children.
type Tree = number | [number, number, Tree, Tree]
type Detector = { trees: unknown[]; intercept: number; cutoff: number }

export function score(detector: Detector, values: number[]) {
  let margin = detector.intercept
  for (let node of detector.trees as Tree[]) {
    while (typeof node !== 'number') {
      node = values[node[0]] <= node[1] ? node[2] : node[3]
    }
    margin += node
  }
  return margin
}

export function lexicalMargin(url: URL, values: number[]) {
  return score(enhanced, [...values, ...lexicalFeatures(url, coefficients)])
}
export function suspiciousStructure(url: URL, base: string, subdomain: string, knownSuffix: boolean) {
  const values = urlFeatures(url, base, subdomain, model.weights)
  // The lexical classifier learns patterns in public hostnames. For unknown
  // namespaces keep using the original structure-only decision.
  if (!knownSuffix) return score(model, values) > model.cutoff
  // Host-only inputs carry less evidence. Use a separately calibrated threshold.
  const cutoff = url.pathname === '/' ? enhanced.rootCutoff : enhanced.cutoff
  return lexicalMargin(url, values) > cutoff
}
