import assert from 'node:assert/strict'
import test from 'node:test'
import { bins, lexicalFeatures, tokens } from '../src/lexical.ts'
import { urlFeatures } from '../src/urlFeatures.ts'
import { lexicalMargin, suspiciousStructure } from '../src/urlRisk.ts'
import { analyze } from '../src/engine.ts'
import structure from '../src/urlModel.json' with { type: 'json' }
import model from '../src/urlLexical.json' with { type: 'json' }

const weights = Int8Array.from(atob(model.lexical), (ch) => ch.charCodeAt(0))

test('the offline URL encoder ignores query strings, fragments, ports, protocol and optional www', () => {
  const clean = new URL('https://example.org/library/books')
  const variation = new URL('http://www.example.org:8080/library/books?token=arbitrary#private')
  assert.deepEqual(tokens(clean), tokens(variation))
  assert.deepEqual(lexicalFeatures(clean, weights), lexicalFeatures(variation, weights))
  for (const bucket of tokens(clean)) {
    assert.equal(new Set(bucket).size, bucket.length)
    assert.ok(bucket.every((k) => Number.isInteger(k) && k >= 0 && k < bins))
  }
  assert.notDeepEqual(tokens(clean), tokens(new URL('https://example.org/other')))
})

test('encoded weights and all split indices match the deployed feature layout', () => {
  assert.equal(weights.length, bins)
  const example = new URL('https://example.org/')
  const vector = [
    ...urlFeatures(example, 'example', '', structure.weights),
    ...lexicalFeatures(example, weights),
  ]
  assert.ok(vector.every(Number.isFinite))
  function validate(n: unknown) {
    if (typeof n === 'number') {
      assert.ok(Number.isFinite(n))
      return
    }
    assert.ok(Array.isArray(n) && n.length === 4)
    assert.ok(Number.isInteger(n[0]) && n[0] >= 0 && n[0] < vector.length)
    assert.ok(Number.isFinite(n[1]))
    validate(n[2])
    validate(n[3])
  }
  assert.ok(model.trees.length > 0 && Number.isFinite(model.intercept) && Number.isFinite(model.cutoff))
  model.trees.forEach(validate)
})

test('benign examples stay unflagged and model output does not disclose link details', async () => {
  for (const path of ['/', '/about', '/library/books?q=privacy', '/help#settings']) {
    const result = await analyze('Link', 'https://example.org' + path, async () => false)
    assert.equal(result.level, 'verify')
    // Check the whole serialized report for leaked input, including mixed case.
    assert.doesNotMatch(JSON.stringify(result), /example\.org|q=privacy|#settings/i)
  }
  assert.equal(suspiciousStructure(new URL('https://example.org'), 'example', '', true), false)
})
test('packed model keeps its deployed numeric scale and separate homepage calibration', () => {
  const url = new URL('https://example.org/about')
  const input = urlFeatures(url, 'example', '', structure.weights)
  assert.ok(Math.abs(lexicalMargin(url, input) - (-5.3277983128998265)) < 1e-6)
  assert.ok(Number.isFinite(model.rootCutoff) && model.rootCutoff > model.cutoff)
})
