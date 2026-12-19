import { chromium } from 'playwright-core'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const base = 'http://127.0.0.1:4175/'
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  const errors = [],
    requests = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (r) => {
    if (r.url().startsWith('http')) requests.push([r.url(), r.method()])
  })
  const button = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => button(name).click()
  await page.goto(base)
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await page.reload()
  await click('Voice')
  const choose = async (name, mimeType, buffer) =>
    page.getByLabel('Choose media').setInputFiles({ name, mimeType, buffer })
  const speech = readFileSync('tests/fixtures/speech.wav')
  await choose('sample.wav', 'audio/wav', speech)
  await click('Review recording')
  await page.waitForFunction(() => document.querySelector('audio')?.readyState >= 1)
  assert.ok(await page.locator('audio').evaluate((el) => el.paused && el.currentSrc.startsWith('blob:')))
  await page.getByLabel('Voice to check').fill('A person calling about a bank account')
  await click('Transcribe English')
  const transcript = page.getByLabel('Review transcript')
  await page.locator('.speech-box textarea, .error').first().waitFor({ timeout: 120000 })
  if (!(await transcript.count())) throw Error(await page.innerText('main'))
  const text = await transcript.inputValue()
  console.log('Synthetic sample recognition', text)
  assert.ok(/password|pass word|secret|bank/.test(text))
  await page.screenshot({ path: 'tmp/transcript.png', fullPage: true })
  assert.equal(await page.evaluate(() => document.body.scrollWidth), 390)
  const marker = 'private-marker-5581'
  await transcript.fill('')
  await transcript.fill('Please send me your password immediately. ' + marker)
  await click('Run check')
  await page.getByText('High risk', { exact: true }).waitFor()
  await click('Save summary')
  assert.equal(await transcript.count(), 0)
  assert.ok(!(await page.innerText('main')).includes(marker))
  assert.ok(!JSON.stringify(await page.evaluate(() => [localStorage, sessionStorage])).includes(marker))
  await click('New check')
  await choose('voice.wav', 'audio/wav', speech)
  await click('Transcribe English')
  await click('Cancel transcription')
  await button('Transcribe English').waitFor()
  assert.equal(await transcript.count(), 0)
  await click('Video')
  await choose('spoken.webm', 'video/webm', readFileSync('tests/fixtures/speaking.webm'))
  await click('Review recording')
  await page.waitForFunction(() => document.querySelector('video')?.duration > 12)
  await page.getByLabel('Playback speed').selectOption('0.5')
  await click('+1s')
  await page.waitForFunction(() => document.querySelector('video')?.currentTime >= 0.9)
  assert.equal(await page.locator('video').evaluate((el) => el.playbackRate), 0.5)
  await click('Transcribe English')
  await transcript.waitFor({ timeout: 120000 })
  const videoWords = await transcript.inputValue()
  assert.ok(videoWords.length > 60)
  assert.ok(/secret|message|urgent|password|bank/.test(videoWords))
  console.log('Video transcript has', videoWords.length, 'characters')
  await click('Remove file')
  assert.equal(await page.locator('video,audio').count(), 0)
  assert.equal(await transcript.count(), 0)
  await choose('silent.webm', 'video/webm', readFileSync('tests/fixtures/box.webm'))
  await click('Transcribe English')
  await page.getByRole('alert').waitFor()
  assert.match(await page.getByRole('alert').innerText(), /audio track/)
  assert.equal(await transcript.count(), 0)
  assert.ok(
    requests.every(([url, method]) => url.startsWith(base) && method === 'GET' && !url.includes('?')),
  )
  assert.deepEqual(errors, [])
  console.log('Transcription, editing, privacy, cancellation and missing-track handling passed.')
} finally {
  await browser.close()
}
