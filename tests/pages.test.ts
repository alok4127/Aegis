import test from 'node:test'
import assert from 'node:assert/strict'
import { analyze } from '../src/engine.ts'
import { pageFeatures } from '../src/pageFeatures.ts'
import { pageDecision } from '../src/pageRisk.ts'
import pageModel from '../src/pageModel.json' with { type: 'json' }

const address = 'https://example.org/'
const saved =
  '<html><title>Library</title><body><p>Books and news</p><form><input type="password" value="private-value"></form></body></html>'
const offline = async () => false

test('bounded inert extraction ignores script text, comments in field values and remote resources', () => {
  const features = pageFeatures(saved, 'example.org', pageModel.terms)!
  assert.ok(features.length && features.every(Number.isFinite))
  assert.deepEqual(
    features,
    pageFeatures(saved.replace('private-value', 'another-value'), 'example.org', pageModel.terms),
  )
  const first = '<html><script>window.test = true</script><p>Books</p></html>'
  assert.deepEqual(
    pageFeatures(first, 'example.org', pageModel.terms),
    pageFeatures(first.replace('window.test = true', 'other()'), 'example.org', pageModel.terms),
  )
  assert.equal(pageFeatures('plain text', 'example.org'), null)
  assert.equal(pageFeatures('<'.repeat(262144) + saved, 'example.org'), null)
  assert.equal(pageDecision(new URL(address), [NaN]), null)
  assert.equal(typeof pageDecision(new URL(address), saved), 'boolean')
  assert.equal(atob(pageModel.terms).length, 131072)
})
test('unavailable page evidence falls back to the normal link detector', async () => {
  const r = await analyze('Link', address, offline)
  for (const pageSource of ['', 'invalid', ' '.repeat(100)]) {
    let checked = true
    const result = await analyze('Link', address, offline, {
      pageSource,
      onPage: (value) => {
        checked = value
      },
    })
    assert.equal(checked, false)
    assert.deepEqual({ ...result, date: 0 }, { ...r, date: 0 })
  }
})
test('page analysis preserves list and explicit reference warnings and does not expose content', async () => {
  let checked = false
  const report = await analyze('Link', address, async () => true, {
    pageSource: saved,
    expected: 'example.net',
    onPage: (value) => {
      checked = value
    },
  })
  assert.ok(checked)
  assert.ok(report.reasons.includes('mismatch'))
  if (report.feed === 'available') assert.ok(report.reasons.includes('listed'))
  assert.doesNotMatch(JSON.stringify(report), /private-value|Library|<form/i)
  const msg = await analyze('Message', 'See you at the library', offline, { pageSource: saved })
  assert.ok(!msg.reasons.includes('pagePattern'))
})
test('legacy and modern script links both count as inert anchors', () => {
  const extract = (scheme: string) =>
    pageFeatures(
      '<html><a href="' + scheme + ':void(0)">Help</a></html>',
      'example.org',
      pageModel.terms,
    )
  assert.deepEqual(extract('VBScript'), extract('JavaScript'))
  assert.notDeepEqual(extract('https'), extract('JavaScript'))
})
