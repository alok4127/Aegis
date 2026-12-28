import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
const browser = await chromium.launch({ channel: 'chrome' })
const base = 'http://127.0.0.1:4175/'
try {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' })
  const errors = [],
    bodies = []
  p.setDefaultTimeout(9000)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('request', (r) => {
    if (r.method() !== 'GET') bodies.push([r.url(), r.postData()])
  })
  const feed = JSON.parse(readFileSync('src/feed.json', 'utf8'))
  const now = new Date().toISOString()
  const domain = 'check-local-update.example'
  const marker = createHash('sha256').update(domain).digest('base64').slice(0, 16)
  feed.hashes = [...new Set([...feed.hashes, marker])].sort()
  feed.date = now
  feed.sources.forEach((s) => {
    s.date = now
  })
  feed.sources[0].count++
  const endpoint = base + 'api/warning-update'
  await p.route(endpoint, (r) => r.fulfill({ json: feed }))
  const click = (n) => p.getByRole('button', { name: n, exact: true }).first().click()
  await p.goto(base)
  await click(/warning lists/i)
  await p.getByText('Offline availability').waitFor()
  await click('Close')
  for (const label of ['Image', 'Voice', 'Video']) {
    await click(label)
    assert.match(
      await p.getByLabel('Choose media').getAttribute('accept'),
      label === 'Image' ? /image/ : label === 'Voice' ? /audio/ : /video/,
    )
  }
  await click('Identity')
  await p.getByLabel('Reference directory').selectOption('hdfc.bank.in')
  await p.getByLabel('Sender or site').fill('support@unrelated.example')
  await p.screenshot({ path: 'tmp/identity7.png', fullPage: true })
  await click('Run check')
  await p.getByText('Unconfirmed sender domain', { exact: true }).waitFor()
  await click('New check')
  await click('Email')
  await p
    .locator('textarea')
    .fill(
      'From: someone@ordinary.example\nAuthentication-Results: sample; dmarc=fail\n\nSend me your password.',
    )
  await click('Run check')
  await p.getByText('Reported email authentication failure', { exact: true }).waitFor()
  await p.locator('.evidence summary').click()
  await click('Already acted?')
  await p.getByRole('button', { name: 'I shared a password or code' }).waitFor()
  assert.equal(
    await p.getByRole('button', { name: 'I shared a password or code' }).getAttribute('aria-expanded'),
    'true',
  )
  await p.getByLabel('Reporting region').selectOption({ label: 'United States' })
  await click('Keep a copy of these steps')
  const checklist = await p.locator('pre').innerText()
  const reportingLink = checklist.split(/\r?\n/).find((line) => line.startsWith('https://'))
  assert.equal(new URL(reportingLink).href, 'https://reportfraud.ftc.gov/')
  assert.ok(!checklist.includes('1930'))
  await p.screenshot({ path: 'tmp/emergency7.png', fullPage: true })
  await click('Close')
  await click('Open navigation')
  await click('Guard')
  assert.deepEqual(bodies, [])
  await p.locator('.updates summary').click()
  await click('Check for updates')
  await click('Apply updated lists')
  await p.getByText('New warning lists applied.').waitFor()
  await p.reload()
  await click('Link')
  await p.getByRole('textbox', {name: 'Link to check', exact: true}).fill(domain)
  await click('Run check')
  await p.getByText('Domain on a warning list', { exact: true }).waitFor()
  await click('Open navigation')
  await click('Guard')
  await p.locator('.updates summary').click()
  await click('Restore bundled lists')
  await p.getByText('Bundled snapshot restored.').waitFor()
  await p.route(endpoint, (r) => r.fulfill({ json: { date: now, hashes: [] } }))
  await click('Check for updates')
  await p.getByText(/Could not verify or save/).waitFor()
  assert.deepEqual(bodies, [
    [endpoint, '{}'],
    [endpoint, '{}'],
  ])
  assert.deepEqual(errors, [])
  console.log(
    'Seven direct modes, coverage, identity, region-specific recovery, warning list review, persistence, restore and bad data rejection passed.',
  )
} finally {
  await browser.close()
}
