import { chromium } from 'playwright-core'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
import { testChrome } from '../scripts/cache.mjs'
const path = resolve('release/Guard')
const browser = await chromium.launchPersistentContext('', {
  headless: true,
  executablePath: testChrome,
  args: ['--disable-extensions-except=' + path, '--load-extension=' + path],
})
try {
  const worker =
    browser.serviceWorkers()[0] || (await browser.waitForEvent('serviceworker', { timeout: 10000 }))
  const base = new URL(worker.url()).host
  const page = await browser.newPage()
  await page.goto('chrome-extension://' + base + '/popup.html')
  await page.waitForSelector('#state')
  await page.waitForFunction(() => document.querySelector('#state').textContent.length > 0)
  console.log(await page.innerText('body'))
  const perms = await worker.evaluate(() => chrome.permissions.getAll())
  assert.ok(!perms.permissions.includes('webNavigation'))
  assert.ok(!perms.permissions.includes('scripting'))
  assert.ok(!perms.permissions.includes('webRequest'))
  assert.deepEqual(perms.origins??[],[])
  const url = 'https://verify-account.example/'
  const select = await worker.evaluate(async (url) => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
    return { id: tab.id, available: !!chrome.contextMenus, registered: !!chrome.action }
  }, url)
  assert.ok(select.registered && select.available)
  await page.evaluate(async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
    await chrome.storage.session.set({
      ['result' + tab.id]: {
        expires: Date.now() + 60000,
        report: { kind: 'Link', level: 'high', reasons: ['listed'] },
      },
    })
  })
  await page.reload()
  await page.getByText('High risk', { exact: true }).waitFor({ timeout: 5000 })
  assert.deepEqual(await worker.evaluate(() => chrome.storage.session.get(null)), {})
  console.log('Guard packaged MV3 extension loaded, default permissions and result clearing verified.')
} finally {
  await browser.close()
}
