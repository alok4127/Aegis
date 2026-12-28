import assert from 'node:assert/strict'
import test from 'node:test'
import { analyze, type Destination } from '../src/engine.ts'
import { nextSteps } from '../src/signals.ts'
import { alphabet, urlFeatures } from '../src/urlFeatures.ts'
import model from '../src/urlModel.json' with { type: 'json' }

const offline = async () => false
const sample = 'https://member-portal-67524.example/'

test('the URL model explains its warning and never returns the submitted link', async () => {
  let review: Destination[] = []
  const report = await analyze('Link', sample + '?token=LOCAL_PRIVATE', offline, {
    onReview: (items) => {
      review = items
    },
  })
  assert.equal(report.level, 'suspicious')
  assert.deepEqual(report.reasons, ['urlPattern'])
  assert.deepEqual(review[0].warnings, ['urlPattern'])
  assert.doesNotMatch(JSON.stringify([review, report]), /LOCAL_PRIVATE/)
  assert.ok(nextSteps(report).some((step) => step.includes('unopened')))
  const repeated = await analyze('Message', sample + ' ' + sample, offline)
  assert.deepEqual(repeated.reasons, ['urlPattern'])
  assert.equal(repeated.level, 'suspicious')
})

test('the model never overrides or doubles an existing warning', async () => {
  const risky = await analyze('Link', sample + 'hidden-reward', offline)
  assert.deepEqual(risky.reasons, ['incentive'])
  assert.equal(risky.level, 'suspicious')
  const credentials = await analyze('Message', 'Give me your password. ' + sample, offline)
  assert.equal(credentials.level, 'high')
  assert.ok(!credentials.reasons.includes('urlPattern'))
  const sender = await analyze(
    'Email',
    'From: a@member-portal-67524.example\n\nMeeting at noon.',
    offline,
  )
  assert.ok(!sender.reasons.includes('urlPattern'))
})

test('routine parameters, fragments and protocol do not change the learned signal', async () => {
  const features = (address: string, sub = '') =>
    urlFeatures(new URL(address), 'shop', sub, model.weights)
  const original = features('https://shop.example/search')
  assert.deepEqual(features('http://www.shop.example/search?q=book#results', 'www'), original)
  for (const path of [
    '/search?q=books',
    '/checkout?ref=home',
    '/support#faq',
    '/app?session=A785Xyty721z',
  ]) {
    const report = await analyze('Link', 'https://shop.example' + path, offline)
    assert.equal(report.level, 'verify', path)
  }
  assert.equal(
    (await analyze('Link', 'http://shop.example/search', offline)).reasons.includes('http'),
    true,
  )
})

test('all packed branches and character profiles match the feature schema', () => {
  const features = urlFeatures(new URL('https://example.org/'), 'example', '', model.weights)
  assert.ok(features.every(Number.isFinite))
  assert.equal(model.weights.length, 3)
  for (const row of model.weights) {
    assert.equal(row.length, alphabet ** 2)
    assert.ok(row.every(Number.isFinite))
  }
  const visit = (node: unknown): void => {
    if (typeof node === 'number') return assert.ok(Number.isFinite(node))
    assert.ok(Array.isArray(node) && node.length === 4)
    assert.ok(Number.isInteger(node[0]) && node[0] >= 0 && node[0] < features.length)
    assert.ok(Number.isFinite(node[1]))
    visit(node[2])
    visit(node[3])
  }
  assert.ok(model.trees.length > 0 && Number.isFinite(model.cutoff) && Number.isFinite(model.intercept))
  model.trees.forEach(visit)
})
