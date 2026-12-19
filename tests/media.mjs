import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const b = await chromium.launch({ channel: 'chrome' })
try {
  const p = await b.newPage()

  const errors = []
  p.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 160))
  })
  p.on('pageerror', (e) => errors.push(e.message))
  const req = []
  const base = 'http://127.0.0.1:4175/'
  p.on('request', (r) => {
    if (r.url().startsWith('http')) req.push([r.url(), r.method()])
  })
  const click = (name) => p.getByRole('button', { name, exact: true }).first().click()
  await p.goto(base)
  await p.waitForSelector('textarea')
  await p.screenshot({ path: 'tmp/advanced.png', fullPage: true })
  await click('Identity')
  await p.getByPlaceholder('contact@example.org').fill('info@different.example')
  await p.getByPlaceholder('example.org', { exact: true }).fill('trusted.example')
  await click('Run check')
  await p.getByText('Unconfirmed sender domain').waitFor()
  await click('Add to private trust profile')
  await p.getByPlaceholder('12+ characters · no recovery').fill('Test-only phrase 2026')
  await click('Start private profiles')
  await p.getByLabel('Nickname').fill('private-alias')
  await click('Save to profile')
  await p.getByText('private-alias', { exact: true }).first().waitFor()
  assert.ok(!(await p.evaluate(() => JSON.stringify(localStorage))).includes('private-alias'))
  await click('Lock')
  await p.getByPlaceholder('12+ characters · no recovery').fill('Test-only phrase 2026')
  await click('Unlock profiles')
  await p.getByText('private-alias', { exact: true }).first().waitFor()
  const download = p.waitForEvent('download')
  await p.getByText('Export encrypted backup', { exact: true }).click()
  const backup = await (await download).path()
  const cleanContext = await b.newContext()
  const other = await cleanContext.newPage()
  await other.goto(base)
  await other.getByRole('button', { name: 'History', exact: true }).click()
  await other.locator('.vault summary').click()
  await other.locator('input[accept=".aegis"]').setInputFiles(backup)
  const phrase = other.getByPlaceholder('12+ characters · no recovery')
  await phrase.fill('wrong-test-passphrase')
  await other.getByRole('button', { name: 'Import backup' }).click()
  await other.locator('.vault [role="alert"]').waitFor()
  assert.equal(await other.evaluate(() => localStorage.getItem('aegis.profiles.v1')), null)
  await phrase.fill('Test-only phrase 2026')
  await other.getByRole('button', { name: 'Import backup' }).click()
  await other.getByText('private-alias', { exact: true }).first().waitFor()
  const secondTab = await cleanContext.newPage()
  await secondTab.goto(base)
  await secondTab.evaluate(() => localStorage.removeItem('aegis.profiles.v1'))
  await other.getByText(/Profiles changed in another tab/).waitFor()
  assert.equal(await other.getByText('private-alias', { exact: true }).count(), 0)
  await cleanContext.close()
  console.log('Verified encrypted profile export, failed password, clean import and cross-tab locking.')
  await click('Guard')
  await p.getByRole('button', { name: 'Prepare offline checks' }).waitFor()
  await p.screenshot({ path: 'tmp/guard.png', fullPage: true })
  await click('Prepare offline checks')
  await p.getByText('Ready offline', { exact: true }).waitFor({ timeout: 150000 })
  await p.setViewportSize({ width: 360, height: 820 })
  await p.screenshot({ path: 'tmp/guard-mobile.png', fullPage: true })
  assert.equal(await p.evaluate(() => document.body.scrollWidth), 360)
  await p.context().setOffline(true)
  await p.reload()
  await p.waitForSelector('textarea')
  await p.setViewportSize({ width: 1280, height: 880 })
  await click('Email')
  await p
    .locator('textarea')
    .fill(
      'URGENT! Send your verification code now to update your account at https://verify-login.example',
    )
  await p.getByRole('checkbox').check()
  await click('Run check')
  await p.getByText('Additional findings').waitFor({ timeout: 120000 })
  const text = await p.innerText('main')
  console.log(text.slice(-550))
  assert.ok(text.includes('English phishing model'))
  await click('New check')
  const png = Buffer.from(
    await p.evaluate(() => {
      const c = document.createElement('canvas')
      c.width = 820
      c.height = 420
      const ctx = c.getContext('2d')
      ctx.fillStyle = 'white'
      ctx.fillRect(0, 0, c.width, c.height)
      ctx.fillStyle = 'black'
      ctx.font = 'bold 48px Arial'
      ctx.fillText('Send your OTP immediately', 40, 180)
      return c.toDataURL().split(',')[1]
    }),
    'base64',
  )
  const wav = Buffer.alloc(44 + 16000 * 2 * 4)
  wav.write('RIFF')
  wav.writeUInt32LE(wav.length - 8, 4)
  wav.write('WAVEfmt ', 8)
  for (const [i, v] of [
    [16, 16],
    [20, 1],
    [22, 1],
    [24, 16000],
    [28, 32000],
    [32, 2],
    [34, 16],
  ])
    wav.writeUInt16LE(v, i)
  wav.write('data', 36)
  wav.writeUInt32LE(wav.length - 44, 40)
  for (let i = 44; i < wav.length; i += 2) wav.writeInt16LE(Math.round(12000 * Math.sin(i * 0.12)), i)
  const video = (await import('node:fs')).readFileSync('tests/fixtures/box.webm')
  for (const [kind, name, mimeType, buffer] of [
    ['Image', 'test.png', 'image/png', png],
    ['Voice', 'test.wav', 'audio/wav', wav],
    ['Video', 'test.webm', 'video/webm', video],
  ]) {
    await click(kind)
    await p.locator('input[type=file]').setInputFiles({ name, mimeType, buffer })
    if (kind !== 'Video') await p.getByRole('checkbox').check()
    await click('Run check')
    await p.locator('.error,.verdict').first().waitFor({ timeout: 120000 })
    const report = await p.innerText('main')
    console.log(report.slice(-610))
    assert.ok(!report.includes('unavailable') && !report.includes('Cannot decode'))
    if (kind === 'Image') {
      assert.ok(
        report.includes('No embedded credentials found'),
        'Unsigned PNG must be recognized offline',
      )
      assert.ok(report.includes('a tighter crop and a JPEG copy'))
        assert.ok(report.includes('High risk') && report.includes('AI-generated imagery'))
    }
    if (kind === 'Voice')
      assert.ok(
        report.includes('Steady tone detected') && !report.includes('generation signal was found'),
      )
    if (kind === 'Video')
      assert.ok(report.includes('Three frames sampled') && report.includes('Visual changes'))
    await click('New check')
  }
  await click('Voice')
  await p.getByLabel('Choose media').setInputFiles('tests/fixtures/speech.wav')
  await click('Transcribe English')
  const review = p.getByLabel('Review transcript')
  await review.waitFor({ timeout: 120000 })
  assert.ok((await review.inputValue()).length > 40)
  await p.getByRole('checkbox').check()
  await click('Run check')
  await p.getByText(/Your reviewed English transcript/).waitFor({ timeout: 120000 })
  const speech = await p.innerText('main')
  assert.ok(speech.includes('Synthetic speech ·') && !speech.includes('Model unavailable'))
  console.log('Offline transcription and speech classifier verified.')
  await click('Guard')
  await click('Remove offline files')
  await click('Remove files')
  await p.getByRole('button', { name: 'Prepare offline checks' }).waitFor()
  assert.ok(await p.evaluate(() => !!localStorage.getItem('aegis.profiles.v1')))
  console.log('Verified full offline model run and pack removal with profiles intact.')
  assert.deepEqual(errors, [])
  assert.ok(req.every(([url, method]) => url.startsWith(base) && method === 'GET' && !url.includes('?')))
  console.log('Model, vault, media and network tests passed.')
} finally {
  await b.close()
}
