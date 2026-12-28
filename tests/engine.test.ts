import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { analyze, limit } from '../src/engine.ts'
import { listed, feedDate, feedStatus } from '../src/reputation.ts'
import { nextSteps } from '../src/signals.ts'

test('credentials raise high risk with concrete advice', async () => {
  const result = await analyze('Message', 'Can you send me your verification code?')
  assert.equal(result.level, 'high')
  assert.ok(nextSteps(result).some((s) => s.includes('codes')))
})
test('negated requests and ordinary security notices', async () => {
  for (const text of [
    'Never share your OTP with anyone.',
    'Do not enable macros in untrusted documents.',
    'We will never ask you for your password.',
  ])
    assert.equal((await analyze('Message', text)).level, 'low')
})
test('repeated weak evidence counts once', async () => {
  const r = await analyze('Message', 'Urgent! '.repeat(100))
  assert.deepEqual(r.reasons, ['pressure'])
  assert.equal(r.level, 'verify')
})
test('uncertainty for short input and unreadable content', async () => {
  assert.equal((await analyze('Message', '🤔')).level, 'unknown')
  assert.equal((await analyze('Message', 'Hi there')).level, 'verify')
})
test('disguised message URLs and hidden characters', async () => {
  const r = await analyze('Message', 'Visit hxxps://paypa1[.]example and send your O\u200bTP')
  assert.equal(r.links, 1)
  for (const reason of ['impersonation', 'obscured', 'credentials'] as const)
    assert.ok(r.reasons.includes(reason))
})
test('no sensitive content in a report or errors', async () => {
  const marker = 'PRIVATE-ABC-999'
  const r = await analyze('Link', 'https://example.com/?token=' + marker)
  assert.ok(!JSON.stringify(r).includes(marker))
  await assert.rejects(analyze('Link', 'oops ' + marker), (e: Error) => !e.message.includes(marker))
})
test('bounded input, malformed links and other protocols', async () => {
  for (const bad of [
    '',
    'javascript:alert(1)',
    'data:text/html,hello',
    'file:///C:/example.txt',
    'skip this',
    'http://',
    'example.org example.com',
  ])
    await assert.rejects(analyze('Link', bad))
  await assert.rejects(analyze('Message', 'a'.repeat(limit + 1)))
  const r = await analyze('Email', 'https://store.example '.repeat(22))
  assert.equal(r.links, 20)
  assert.ok(r.partial)
})
test('email reply comparison uses registered domains', async () => {
  const a = await analyze('Email', 'From: help@one.example\nReply-To: mail@two.example')
  assert.ok(a.reasons.includes('headers'))
  assert.equal(a.links, 2)
  const b = await analyze('Email', 'From: me@example.org\nReply-To: help@service.example.org')
  assert.ok(!b.reasons.includes('headers'))
})
test('links with deceptive authority and international domains', async () => {
  assert.ok((await analyze('Link', 'https://example.com@other.example')).reasons.includes('disguise'))
  assert.ok((await analyze('Link', 'https://bücher.example')).reasons.includes('unicode'))
  assert.equal((await analyze('Link', 'https://www.example.com')).level, 'verify')
})
test('domain list checks exact host and descendants, stopping at public suffix', async () => {
  const hashes = new Set(
    ['bad.example', 'co.uk'].map((s) => createHash('sha256').update(s).digest('base64').slice(0, 16)),
  )
  assert.equal(await listed('bad.example', hashes), true)
  assert.equal(await listed('one.bad.example', hashes), true)
  assert.equal(await listed('notbad.example', hashes), false)
  assert.equal(await listed('safe.co.uk', hashes), false)
})
test('list age and failure never turn a link into an all clear', async () => {
  const date = Date.parse(feedDate)
  assert.equal(feedStatus(date), 'available')
  assert.equal(feedStatus(date + 7 * 86400000), 'expired')
  assert.equal(feedStatus(date - 2 * 3600000), 'expired')
  const real = Date.now
  try {
    Date.now = () => date
    assert.equal((await analyze('Link', 'example.org', async () => true)).level, 'high')
    const r = await analyze('Link', 'example.org', async () => {
      throw Error()
    })
    assert.equal(r.feed, 'unavailable')
    assert.equal(r.level, 'verify')
    Date.now = () => date + 8 * 86400000
    const stale = await analyze('Link', 'example.org', async () => true)
    assert.equal(stale.feed, 'expired')
    assert.equal(stale.level, 'verify')
  } finally {
    Date.now = real
  }
})
test('request to enable active content is flagged without opening a file', async () => {
  const result = await analyze('Email', 'Please enable macros to read this invoice.')
  assert.ok(result.reasons.includes('macros'))
  assert.equal(result.level, 'high')
})
test('a concealed or guaranteed benefit in a landing path warrants independent verification', async () => {
  for (const path of [
    'campaign/hidden-bonus/',
    'Confidential_Gift',
    'redeem-your-guaranteed-cash-reward',
    'claimSecretPrize',
    'guaranteed%2520returns',
    'unlock%2Dhidden%2Dpayout',
  ]) {
    const result = await analyze('Link', 'https://promo.example/' + path, async () => false)
    assert.equal(result.level, 'suspicious', path)
    assert.deepEqual(result.reasons, ['incentive'], path)
    assert.ok(nextSteps(result).some((step) => step.includes('unopened')))
  }
})
test('ordinary promotions and unrelated URL text do not count as promised benefits', async () => {
  for (const path of [
    'offers',
    'weekly-offer',
    'exclusive-discount',
    'private-sale',
    'reward-program',
    'confidential',
    'secrets',
    'guaranteed-delivery',
    'hidden-fields',
    'secretary-bonus',
    'secret/offer',
    'secret?item=reward',
    'search?q=guaranteed+reward',
    'how-to-spot-a-hidden-bonus',
    'hidden-bonus/prevention',
    'confidentiality-offer',
    'deals#guaranteed-prize',
    'guides/%ZZ-secret',
    'rewards?token=secret',
  ]) {
    const result = await analyze('Link', 'https://shop.example/' + path, async () => false)
    assert.equal(result.level, 'verify', path)
    assert.deepEqual(result.reasons, [], path)
  }
})
test('link clues stay local, apply to embedded links and score once across repeated URLs', async () => {
  const url = 'https://store.example/hidden-prize?token=PRIVATE-987'
  const result = await analyze('Message', 'See ' + url + ' and ' + url, async () => false)
  assert.equal(result.level, 'suspicious')
  assert.deepEqual(result.reasons, ['incentive'])
  assert.ok(!JSON.stringify(result).includes('PRIVATE-987'))
  const nested = await analyze(
    'Link',
    'https://redirect.example/?url=' + encodeURIComponent(url),
    async () => false,
  )
  assert.ok(nested.reasons.includes('incentive'))
  assert.ok(nested.reasons.includes('redirect'))
})
