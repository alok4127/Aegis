import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const b = await chromium.launch({ channel: 'chrome' })
try {
  const p = await b.newPage({ viewport: { width: 375, height: 820 } })
  const base = 'http://127.0.0.1:4175/'
  p.setDefaultTimeout(10000)
  await p.goto(base)
  await p.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await p.reload()
  await p.waitForSelector('textarea')
  await p.screenshot({ path: 'tmp/mobile.png', fullPage: true })
  await p.getByRole('button', { name: 'Image', exact: true }).click()
  await p.screenshot({ path: 'tmp/mobilemedia.png', fullPage: true })
  await p.getByRole('button', { name: 'Email', exact: true }).click()
  await p.locator('textarea').fill('Urgent! Send a verification code for your account now.')
  await p.getByRole('checkbox').check()
  await p.getByRole('button', { name: 'Run check', exact: true }).click()
  await p.getByText(/English phishing model ·/).waitFor({ timeout: 90000 })
  await p.goto('about:blank')
  await p.setContent(
    '<form method="POST" enctype="multipart/form-data" action="' +
      base +
      'receive"><input name="text" value="Synthetic private share test"><button>Share</button></form>',
  )
  await p.getByText('Share', { exact: true }).click()
  await p.waitForSelector('textarea')
  console.log(p.url(), await p.locator('textarea').inputValue())
  await p.waitForFunction(
    () => document.querySelector('textarea')?.value === 'Synthetic private share test',
  )
  assert.equal(p.url(), base)
  await p.context().setOffline(true)
  await p.reload()
  await p.waitForSelector('textarea')
  assert.equal(await p.locator('textarea').inputValue(), '')
  await p.locator('textarea').fill('Send me your OTP urgently')
  await p.getByRole('button', { name: 'Run check', exact: true }).click()
  await p.getByText('High risk', { exact: true }).waitFor()
  console.log('PWA offline and share delivery verified')
} finally {
  await b.close()
}
