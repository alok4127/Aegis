import { chromium } from 'playwright-core'
import { X509Certificate } from 'node:crypto'
import assert from 'node:assert/strict'
import { tlsFixture } from './local-tls.mjs'
import { certificate } from '../scripts/certificate.mjs'

const origin = 'http://127.0.0.1:4175'
const { cert } = tlsFixture()
const leaf = new X509Certificate(cert)
const encoded = leaf.raw.toString('base64')
const host = 'cert.example'
const report = certificate(host, encoded)
assert.ok(report.matches && !report.ca && report.when === 'current')
assert.equal(report.fingerprint, leaf.fingerprint256)
assert.equal(certificate('wrong.example', encoded).matches, false)
assert.equal(certificate(host, encoded, Date.parse(report.from) - 1).when, 'future')
assert.equal(certificate(host, encoded, Date.parse(report.to) + 1).when, 'expired')
assert.throws(() => certificate(host, 'invalid'))
assert.throws(() => certificate(host, Buffer.concat([leaf.raw, leaf.raw]).toString('base64')))
const endpoint = origin + '/api/certificate'
const post = (body, from = origin) =>
  fetch(endpoint, {
    method: 'POST',
    headers: { Origin: from, 'Content-Type': 'application/json', 'X-Aegis': '1' },
    body: JSON.stringify(body),
  })
assert.equal((await post({ host, encoded }, 'https://other.example')).status, 403)
assert.equal((await post({ host, encoded, extra: true })).status, 400)
assert.equal((await post({ host, encoded: 'bad' })).status, 400)
assert.equal((await post({ host, encoded: 'A'.repeat(45000) })).status, 403)
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const p = await browser.newPage({
    viewport: { width: 320, height: 760 },
    serviceWorkers: 'block',
    reducedMotion: 'reduce',
  })
  p.setDefaultTimeout(8000)
  const button = (name) => p.getByRole('button', { name, exact: true }).first()
  const seen = []
  p.on('request', (r) => {
    if (r.method() !== 'GET' || !r.url().startsWith(origin + '/')) seen.push([r.url(), r.postDataJSON()])
  })
  await p.goto(origin)
  await button('Link').click()
  const input = p.getByLabel('Link to check')
  const details = p.locator('.certificate')
  const picker = details.getByLabel('Public certificate')
  const check = button('Check certificate locally')
  await input.fill('https://cert.example/private-path?code=private')
  await details.locator('summary').press('Enter')
  await picker.setInputFiles({
    name: 'wrong.crt',
    mimeType: 'text/plain',
    buffer: Buffer.from('Invalid certificate data'.repeat(5)),
  })
  await check.click()
  await details.getByRole('alert').waitFor()
  assert.deepEqual(seen, [])
  await picker.setInputFiles({ name: 'public.pem', mimeType: 'text/plain', buffer: Buffer.from(cert) })
  const response = p.waitForResponse(endpoint)
  await check.click()
  assert.equal((await response).headers()['cache-control'], 'no-store')
  await details.getByText('Hostname and dates match.').waitFor()
  assert.deepEqual(seen, [[endpoint, { host, encoded }]])
  assert.equal(await p.evaluate(() => document.body.scrollWidth), 320)
  await p.screenshot({ path: 'tmp/certificate.png', fullPage: true })
  await input.fill('wrong.example')
  await details.getByRole('status').waitFor({ state: 'hidden' })
  await picker.setInputFiles({
    name: 'public.der',
    mimeType: 'application/octet-stream',
    buffer: leaf.raw,
  })
  await check.click()
  await details.getByText(/Hostname mismatch/).waitFor()
  assert.deepEqual(seen[1], [endpoint, { host: 'wrong.example', encoded }])
  await button('Remove certificate').click()
  assert.equal(await picker.inputValue(), '')
  await picker.setInputFiles({
    name: 'public.der',
    mimeType: 'application/octet-stream',
    buffer: leaf.raw,
  })
  await button('Clear').click()
  assert.equal(await picker.inputValue(), '')
  assert.equal(await p.evaluate(() => JSON.stringify([localStorage, sessionStorage])), '[{},{}]')
  assert.equal(seen.length, 2)
  console.log('Local certificate comparison, rejected inputs, limited requests and clearing passed.')
} finally {
  await browser.close()
}
