import { chromium } from 'playwright-core'
import { AxeBuilder } from '@axe-core/playwright'
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
const browser = await chromium.launch({ channel: 'chrome' })
const lines = []
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    serviceWorkers: 'block',
  })
  const page = await context.newPage()
  page.setDefaultTimeout(6500)
  const click = (name) => page.getByRole('button', { name, exact: true }).first().click()
  const requests = []
  page.on('request', (r) => {
    if (r.method() !== 'GET') requests.push(r.method())
  })
  await page.goto('http://127.0.0.1:4175/')
  await page.waitForSelector('textarea')
  async function check(view) {
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze()
    for (const v of results.violations)
      console.log(
        view,
        v.id,
        v.impact,
        v.nodes.slice(0, 3).map((n) => [n.target, n.failureSummary.slice(0, 160)]),
      )
    lines.push([
      view,
      results.passes.length,
      results.violations.map((v) => v.id),
      results.incomplete.length,
    ])
    assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth), view)
  }
  await check('Check')
  await page.locator('textarea').fill('Your receipt is at https://billing.example/receipt')
  await page.locator('.message-reference summary').press('Enter')
  await page.getByLabel('Known official domain').fill('vendor.example')
  await check('Message domain comparison')
  await click('Run check')
  await page.getByText('Different domain', { exact: true }).waitFor()
  await check('Comparison result')
  await click('New check')
  await click('Link')
  await page.locator('.certificate summary').press('Enter')
  await check('Certificate picker')
  await click('Email')
  await page.getByRole('textbox', { name: 'Known official domain' }).fill('vendor.example')
  await page
    .locator('textarea')
    .fill('From: Billing <info@billing.example>\nPay the invoice using the new bank account details.')
  await click('Run check')
  await page.getByText('Unconfirmed sender domain').waitFor()
  await page.getByText('Changed payment destination').waitFor()
  await check('Email result')
  await click('Open navigation')
  await click('Safety guide')
  await click('Start exercise')
  await check('Guide')
  for (const [index, choice] of [0, 1, 1, 1, 0].entries()) {
    await page.locator('.practice .choice').nth(choice).click()
    await click(index === 4 ? 'See results' : 'Next scenario')
  }
  await page.getByText('4 of 5 safer choices').waitFor()
  const download = page.getByRole('button', { name: 'Download practice results' })
  assert.ok(await download.isDisabled())
  await page.locator('.practice input').check()
  const done = page.waitForEvent('download')
  await download.click()
  const file = await (await done).path()
  const data = JSON.parse(readFileSync(file, 'utf8'))
  assert.match(
    execFileSync(process.execPath, ['scripts/practice-results.mjs', file], {
      encoding: 'utf8',
      windowsHide: true,
    }),
    /Practice files reviewed 1/,
  )
  assert.deepEqual(data, {
    exercise: 'practice-1',
    correct: [true, true, true, false, true],
    helpfulness: null,
    trust: null,
  })
  await click('End and clear')
  await page.getByText('Start exercise').waitFor()
  assert.equal(await page.evaluate(() => JSON.stringify(localStorage).includes('practice-1')), false)
  assert.deepEqual(requests, [])
  for (const view of ['Guard', 'History', 'Account and family']) {
    if (view !== 'Account and family') await click('Open navigation')
    await click(view)
    await check(view)
  }
  await page.setViewportSize({ width: 1280, height: 850 })
  await page.emulateMedia({ colorScheme: 'light' })
  await click('Appearance')
  await click('Light')
  await page.waitForSelector('html[data-theme="Light"]')
  await click('Check')
  await check('Desktop check in light mode')
  writeFileSync(
    'ACCESSIBILITY.md',
    [
      '# Automated accessibility checks',
      '',
      'Chrome with axe-core. WCAG 2.0 and 2.1 A and AA tags on selected screens. Counts refer to rules. Manual keyboard, assistive technology and comprehension testing with users remains necessary.',
      '',
      'View | Passed | Violations | Needs review',
      '---|---:|---|---:',
      ...lines.map(([name, passed, errors, manual]) =>
        [name, passed, errors.join(', ') || 'None detected', manual].join(' | '),
      ),
      '',
    ].join('\n'),
  )
  assert.ok(lines.every((r) => r[2].length === 0))
  console.log('Practice, business email, export consent and automated accessibility checks passed.')
} finally {
  await browser.close()
}
