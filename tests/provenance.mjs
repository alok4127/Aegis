import { chromium } from 'playwright-core'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
const file = join(
  process.env.AEGIS_BUILD_CACHE || join(process.env.LOCALAPPDATA, 'Aegis', 'build-cache'),
  'c2pa-06-C.jpg',
)
const bytes = readFileSync(file)
assert.equal(
  createHash('sha256').update(bytes).digest('hex'),
  'a2d14755db55de67a47c04090340d8266e892367be4104a45626d7a6fa6e9ffd',
)
const b = await chromium.launch({ channel: 'chrome' })
try {
  const page = await b.newPage({ serviceWorkers: 'block' })
  const base = 'http://127.0.0.1:4175/'
  const rejected = []
  await page.route('**/*', (r) => {
    if (r.request().method() === 'GET' && r.request().url().startsWith(base)) return r.continue()
    rejected.push(r.request().method())
    return r.abort()
  })
  await page.goto(base)
  const check = () =>
    page.evaluate(async (encoded) => {
      const { verify } = await import('/runtime/credentials.mjs')
      const data = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0))
      return verify(new Blob([data], { type: 'image/jpeg' }), AbortSignal.timeout(20000))
    }, bytes.toString('base64'))
  assert.equal(await check(), 'valid')
  bytes[bytes.length - 100] ^= 1
  assert.equal(await check(), 'invalid')
  assert.deepEqual(rejected, [])
  console.log('Original and tampered C2PA fixture distinguished locally.')
} finally {
  await b.close()
}
