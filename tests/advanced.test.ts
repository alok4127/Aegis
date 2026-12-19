import { test } from 'node:test'
import assert from 'node:assert/strict'
import { analyze } from '../src/engine.ts'
test('media without evidence stays uncertain', async () => {
  for (const kind of ['Voice', 'Video', 'Image'] as const)
    assert.equal((await analyze(kind, '')).level, 'verify')
})
test('a matching sender does not establish identity', async () => {
  const result = await analyze('Interaction', '', undefined, {
    sender: 'a@help.example.org',
    expected: 'example.org',
  })
  assert.equal(result.level, 'verify')
  const mismatch = await analyze('Interaction', '', undefined, {
    sender: 'a@help.test',
    expected: 'example.org',
  })
  assert.ok(mismatch.reasons.includes('mismatch'))
  await assert.rejects(analyze('Interaction', '', undefined, { sender: 'a@help.test' }))
})
test('regional payment and verification language', async () => {
  for (const text of ['ओटीपी भेजो', 'OTP bhejo', 'Digital arrest. Pay ₹2000 now'])
    assert.equal((await analyze('Message', text)).level, 'high')
  assert.ok(!(await analyze('Message', 'ओटीपी किसी को मत बताना')).reasons.includes('credentials'))
  const r = await analyze('Image', 'upi://pay?pa=sample@example')
  assert.ok(r.reasons.includes('upi'))
})
test('model scores only add evidence', async () => {
  assert.equal(
    (await analyze('Email', 'Some ordinary text in this example', undefined, { model: true })).level,
    'suspicious',
  )
  assert.equal((await analyze('Email', 'Send your OTP now', undefined, { model: false })).level, 'high')
})
test('secrecy and coercion receive actionable warnings', async () => {
  const r = await analyze('Interaction', 'Send private photos. Keep this secret.')
  assert.ok(r.reasons.includes('intimacy'))
  assert.equal(r.level, 'high')
})
test('nested destinations are checked offline without saving addresses', async () => {
  const calls: string[] = []
  const privateURL =
    'https://safe.example/go?next=' +
    encodeURIComponent(encodeURIComponent('https://account.bad.example/PRIVATE-KEY'))
  let details = ''
  const report = await analyze(
    'Link',
    privateURL,
    async (host) => {
      calls.push(host)
      return host === 'account.bad.example'
    },
    {
      onReview: (rows) => {
        details = JSON.stringify(rows)
      },
    },
  )
  assert.equal(report.links, 2)
  assert.ok(report.reasons.includes('redirect'))
  assert.ok(details.includes('bad.example') && !details.includes('PRIVATE-KEY'))
  assert.ok(!JSON.stringify(report).includes('example'))
  if (report.feed === 'available') {
    assert.equal(report.level, 'high')
    assert.deepEqual(calls, ['safe.example', 'account.bad.example'])
  }
})
test('a failed lookup does not hide an independent warning-list match', async () => {
  const report = await analyze('Link', 'https://clock.example/?url=%2F%2Fbad.example', async (host) => {
    if (host === 'clock.example') throw Error()
    return true
  })
  assert.equal(report.links, 2)
  if (report.feed !== 'expired' && globalThis.crypto?.subtle) {
    assert.equal(report.feed, 'unavailable')
    assert.ok(report.reasons.includes('listed'))
  }
})
test('email display name cannot conceal the sender domain', async () => {
  const r = await analyze(
    'Email',
    'From: "Accounts <accounts@real.example>" <support@paypa1.example>\nReply-To: support@real.example',
  )
  assert.ok(r.reasons.includes('impersonation'))
  assert.ok(r.reasons.includes('headers'))
  assert.equal(r.links, 2)
  await assert.rejects(
    analyze('Interaction', '', undefined, {
      sender: 'x@one.example@two.example',
      expected: 'two.example',
    }),
  )
})
test('request context and Indian language patterns', async () => {
  for (const s of [
    'Top up your account to unlock your earnings from tasks',
    'अभी ओटीपी साझा करें',
    'Please OTP bta do',
  ])
    assert.equal((await analyze('Message', s)).level, 'high')
  for (const s of [
    'I cannot video call during the meeting',
    'Please send your share of the lunch bill ₹250',
  ])
    assert.equal((await analyze('Interaction', s)).level, 'verify')
  assert.equal(
    (await analyze('Message', 'Pay your share of the bill ₹50 right now. Keep this secret.')).level,
    'high',
  )
})
