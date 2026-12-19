import test from 'node:test'
import assert from 'node:assert/strict'
import { frameDifference, describeTimeline } from '../src/timeline.ts'
import { analyze } from '../src/engine.ts'
import { inspectHeaders } from '../src/identity.ts'
test('scene comparison localizes an abrupt visual change without assigning fraud risk', () => {
  const dark = new Uint8ClampedArray([0, 0, 0, 255])
  const white = new Uint8ClampedArray([255, 255, 255, 255])
  assert.equal(frameDifference(dark, white), 1)
  assert.equal(frameDifference(white, white), 0)
  assert.throws(() => frameDifference(white, dark.slice(1)))
  assert.match(
    describeTimeline([
      { time: 0, change: 0 },
      { time: 2, change: 0.002 },
      { time: 4, change: 1 },
    ]),
    /2.0s and 4.0s/,
  )
})
test('pasted headers are untrusted and matching domains cannot cancel other warnings', async () => {
  const email =
    'From: Service <support@hdfc.bank.in>\nAuthentication-Results: sample.example;\n dkim=fail; spf=softfail\n\nYour receipt'
  assert.deepEqual(inspectHeaders(email).failures, ['spf', 'dkim'])
  const r = await analyze('Email', email, async () => false, { expected: 'hdfc.bank.in' })
  assert.ok(r.reasons.includes('authentication'))
  assert.ok(!r.reasons.includes('mismatch') && !r.reasons.includes('impersonation'))
  const forged = await analyze(
    'Email',
    'From: alert@test.example\nFrom: info@other.example\nAuthentication-Results: x; dkim=pass\n\nSend your OTP now',
    async () => false,
  )
  assert.ok(forged.reasons.includes('multipleSenders') && forged.level === 'high')
  assert.equal(inspectHeaders('Subject: Test\n\nAuthentication-Results: spf=fail').failures.length, 0)
  const wrong = await analyze('Link', 'https://icici.bank.in.login.example', async () => false, {
    expected: 'icici.bank.in',
  })
  assert.ok(wrong.reasons.includes('mismatch') && wrong.reasons.includes('impersonation'))
})
