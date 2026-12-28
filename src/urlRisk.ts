import model from './urlModel.json' with { type: 'json' }
import { urlFeatures } from './urlFeatures.ts'

// A leaf contributes a logit. Branches contain a feature index, threshold and two children.
type Tree = number | [number, number, Tree, Tree]
const trees = model.trees as Tree[]

export function suspiciousStructure(url: URL, base: string, subdomain: string) {
  const values = urlFeatures(url, base, subdomain, model.weights)
  let margin = model.intercept
  for (let node of trees) {
    while (typeof node !== 'number') {
      node = values[node[0]] <= node[1] ? node[2] : node[3]
    }
    margin += node
  }
  return margin > model.cutoff
}
