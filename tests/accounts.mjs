import {totp} from '../scripts/factors.mjs'
import { chromium } from 'playwright-core'
import { readFileSync } from 'node:fs'
import { spawn } from 'node:child_process'
import assert from 'node:assert/strict'
const url = 'http://127.0.0.1:4197/'
const worker = spawn(process.execPath, ['scripts/serve.mjs'], {
  env: {
    ...process.env,
    AEGIS_PORT: '4197',
    AEGIS_DATABASE: ':memory:',
    AEGIS_ORIGIN: '',
    AEGIS_STRIPE_SECRET: '',
  },
  stdio: ['ignore', 'pipe', 'inherit'],
  windowsHide: true,
})
let b
try {
  await new Promise((resolve, reject) => {
    worker.once('exit', () => reject(Error('Isolated test server unavailable')))
    worker.stdout.once('data', (data) =>
      data.toString().trim() === url ? resolve() : reject(Error('Unexpected server')),
    )
  })
  b = await chromium.launch({ channel: 'chrome' })
  const p = await b.newPage({ viewport: { width: 1280, height: 840 } })
  const other = await b.newPage({ viewport: { width: 360, height: 810 } })
  const guest = await b.newPage({ viewport: { width: 390, height: 820 } })
  const failures = [],
    requests = []
  for (const page of [p, other, guest]) {
    page.setDefaultTimeout(8000)
    page.on('pageerror', (e) => failures.push(e.name))
    page.on('request', (r) => {
      if (r.url().includes('/api/')) requests.push(r.postData())
    })
    await page.goto(url)
  }
  const click = (page, name) => page.getByRole('button', { name, exact: true }).first().click()
  const open = (page) => click(page, 'Account and family')
  async function register(page) {
    await open(page)
    await click(page, 'New account')
    const key = await page.getByLabel('New account key').inputValue()
    await page.getByRole('checkbox').check()
    await click(page, 'Create account')
    await page.getByText('Encrypted history', { exact: true }).waitFor()
    return key
  }
  const marker = 'private-recording-123'
  await p.getByRole('textbox').fill('Send me your password immediately ' + marker)
  await click(p, 'Run check')
  await click(p, 'Save summary')
  assert.equal(requests.length, 0)
  const key = await register(p)
  await click(p, 'Review sync')
  await click(p, 'Sync 1 summary')
  await p.getByText(/Encrypted history synced/).waitFor()
  assert.ok(
    !JSON.stringify(requests).includes('credentials') && !JSON.stringify(requests).includes(marker),
  )
  assert.ok(!(await p.evaluate(() => JSON.stringify([localStorage, sessionStorage]))).includes(key))
  await open(other)
  await other.getByLabel('Private account key').fill(key)
  await click(other, 'Unlock account')
  await click(other, 'Review sync')
  await click(other, 'Sync 1 summary')
  await other.getByText(/Encrypted history synced/).waitFor()
  assert.equal(
    await other.evaluate(() => JSON.parse(localStorage.getItem('aegis.history'))[0].level),
    'high',
  )
  await click(p, 'Refresh')
  await click(p, 'Create circle')
  await click(p, 'Create invitation')
  const code = await p.getByLabel(/Invitation code/).inputValue()
  await register(guest)
  await guest.getByLabel('One-time invitation').fill(code)
  await click(guest, 'Join circle')
  await guest.getByText(/You joined/).waitFor()
  assert.equal(await guest.evaluate(() => localStorage.getItem('aegis.history')), null)
  await guest.getByLabel('Choose a reminder').selectOption('codes')
  await click(guest, 'Share with circle')
  await guest.getByText(/Reminder shared/).waitFor()
  await click(p, 'Refresh')
  await p.locator('.circle-note').waitFor()
  assert.equal(await p.getByText('Remove member').count(), 1)
  await p.getByLabel('Where did it happen?').selectOption('email')
  await p.getByLabel('What happened?').selectOption('deposit')
  await click(p, 'Share these two labels')
  await p.getByText(/Pattern recorded/).waitFor()
  assert.deepEqual(JSON.parse(requests.at(-1)), { channel: 'email', category: 'deposit' })
  await click(guest, 'Refresh')
  await guest.getByText('Account refreshed.').waitFor()
  assert.equal(await guest.getByText('Withdraw report').count(), 0)
  await click(p, 'Withdraw report')
  await p.getByText(/Pattern withdrawn/).waitFor()
  await p.screenshot({ path: 'tmp/account.png', fullPage: true })
  await guest.screenshot({ path: 'tmp/circle.png', fullPage: true })
  assert.equal(await guest.evaluate(() => document.body.scrollWidth), 390)
  for (const width of [320, 360, 768, 940, 1030, 1280]) {
    await other.setViewportSize({ width, height: 820 })
    assert.ok(
      await other.evaluate(() => {
        // The desktop rail stacks controls vertically. Mobile uses a single row.
        const header = document.querySelector('header')
        const bounds = header.getBoundingClientRect()
        const buttons = [...header.querySelectorAll('button')]
          .map(button => button.getBoundingClientRect())
          .filter(rect => rect.width && rect.height)
        return (
          document.body.scrollWidth === innerWidth &&
          header.scrollWidth <= header.clientWidth + 1 &&
          buttons.length > 0 &&
          buttons.every((a, index) =>
            a.left >= bounds.left - 1 && a.right <= bounds.right + 1 &&
            buttons.slice(index + 1).every(b =>
              a.right <= b.left + 1 || b.right <= a.left + 1 ||
              a.bottom <= b.top + 1 || b.bottom <= a.top + 1
            )
          )
        )
      }),
      'Header overflow at ' + width,
    )
  }
  p.on('dialog', (dialog) => dialog.accept())
  await click(p, 'Remove member')
  await p.getByText('Remove member').waitFor({ state: 'hidden' })
  await click(guest, 'Refresh')
  await guest.getByText('Join circle', { exact: true }).waitFor()
  await click(p, 'Replace account key')
  const replacement = await p.getByLabel('Replacement key', { exact: true }).inputValue()
  await p.getByRole('checkbox').check()
  await click(p, 'Revoke old key')
  await p.getByText(/Key replaced/).waitFor()
  await click(other, 'Refresh')
  await other.getByText(/Check your account key/).waitFor()
  await click(other, 'Lock account')
  await other.getByLabel('Private account key').fill(replacement)
  await click(other, 'Unlock account')
  await click(other, 'Review sync')
  await other.getByText(/1 on server/).waitFor()
  const download = other.waitForEvent('download')
  await click(other, 'Export account data')
  const data = readFileSync(await (await download).path(), 'utf8')
  assert.equal(JSON.parse(data).summaries.length, 1)
  for (const item of [marker, key, replacement]) assert.ok(!data.includes(item))
  await click(other,'Set up authenticator')
  const seed=await other.getByLabel('Authenticator setup key').inputValue()
  const recovery=await other.getByLabel('One-time recovery key').inputValue()
  const bits=[...seed].map(c=>'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5,'0')).join('')
  await other.getByLabel('I saved my recovery key separately.').check()
  await other.getByLabel('Authenticator code').fill(totp(Buffer.from(bits.match(/.{8}/g).map(s=>parseInt(s,2))),Math.floor(Date.now()/30000)))
  await click(other,'Enable two-step sign-in')
  await other.getByText(/Two-step sign-in enabled/).waitFor()
  await click(other,'End other sessions')
  await other.getByText(/Other authenticator sessions ended/).waitFor()
  await click(other,'Lock account')
  await other.getByLabel('Private account key').fill(replacement)
  await click(other,'Unlock account')
  await click(other,'Use recovery key')
  await other.getByLabel('Recovery key',{exact:true}).fill(recovery)
  await click(other,'Recover and disable two-step sign-in')
  await other.getByText(/Recovery key used/).waitFor()
  for(const secret of [recovery,seed])assert.ok(!(await other.evaluate(()=>JSON.stringify([localStorage,sessionStorage]))).includes(secret))
  await click(p, 'Delete server account')
  await p.getByText(/Server account deleted/).waitFor()
  assert.ok(await p.evaluate(() => !!localStorage.getItem('aegis.history')))
  assert.deepEqual(failures, [])
  console.log(
    'Encrypted cross-browser merge, family permissions, account deletion, privacy and responsive layouts passed.',
  )
} finally {
  await b?.close()
  worker.kill()
}
