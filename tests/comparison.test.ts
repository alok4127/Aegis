import { test } from 'node:test'
import assert from 'node:assert/strict'
import { analyze, certificateHost, type Destination } from '../src/engine.ts'
import { nextSteps } from '../src/signals.ts'

test('a matching email sender does not vouch for a different payment link', async () => {
  let review: Destination[] = []
  const report = await analyze(
    'Email',
    'From: Billing\n <billing@mail.shop.example>\n\nSee https://new.example/private-path for your receipt.',
    async () => false,
    {
      expected: 'shop.example',
      onReview: (items) => {
        review = items
      },
    },
  )
  assert.equal(report.level, 'suspicious')
  assert.deepEqual(report.reasons, ['destinationMismatch'])
  assert.deepEqual(
    review.map((r) => [r.source, r.domain, r.reference]),
    [
      ['Address', 'new.example', 'shop.example'],
      ['Sender', 'shop.example', 'shop.example'],
    ],
  )
  assert.match(nextSteps(report)[0], /unopened/)
  assert.doesNotMatch(JSON.stringify(review), /private-path|billing@/)
  assert.doesNotMatch(JSON.stringify(report), /example|billing|private-path/)
})

test('optional reference covers message links, embedded URLs and private suffixes', async () => {
  const expected = 'store.example'
  const clean = await analyze('Message', 'See https://help.store.example', undefined, { expected })
  assert.equal(clean.level, 'verify')
  assert.deepEqual(clean.reasons, [])
  for (const kind of ['Message', 'Link'] as const) {
    const r = await analyze(
      kind,
      'https://store.example/?to=https%3A%2F%2Felsewhere.example',
      undefined,
      { expected },
    )
    assert.ok(r.reasons.includes('destinationMismatch'))
  }
  const tenant = await analyze('Message', 'See two.github.io', undefined, { expected: 'one.github.io' })
  assert.ok(tenant.reasons.includes('destinationMismatch'))
  await assert.rejects(analyze('Message', 'no address', undefined, { expected }))
  await assert.rejects(
    analyze('Message', 'see store.example', undefined, { expected: 'https://x@y.example' }),
  )
})

test('quoted sender fields in the body are not used for comparison', async () => {
  const report = await analyze(
    'Email',
    'Subject: Fwd\n\nFrom: other@shop.example\nSee https://new.example',
    undefined,
    { expected: 'shop.example' },
  )
  assert.deepEqual(report.reasons, ['destinationMismatch'])
  assert.equal(report.links, 1)
})

test('safety reminders and requests are evaluated separately', async () => {
  for (const s of [
    'Never share your screen with unknown callers.',
    'Do not tell anyone your PIN.',
    'Never share your OTP with anyone.',
    'Never share your OTP. Please check your bank app.',
    'Do not install TeamViewer for support.',
  ])
    assert.deepEqual((await analyze('Message', s)).reasons, [])
  for (const s of [
    'Never share your OTP, but send me your password.',
    'Text me the six-digit code.',
    'Please send me the 6 digit code from the text.',
  ])
    assert.deepEqual((await analyze('Message', s)).reasons, ['credentials'])
})

test('the certificate tool only accepts a single host without user information', () => {
  assert.equal(certificateHost('https://CERT.example:443/path?code=private'), 'cert.example')
  for (const invalid of [
    'user@cert.example',
    'two addresses.example',
    'file:///C:/notes',
    'data:text/plain,test',
  ])
    assert.equal(certificateHost(invalid), '')
})
