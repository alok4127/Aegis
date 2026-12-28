// Use an isolated test copy with the opt-in permissions pre-granted. Never touch a user's profile.
import { chromium } from 'playwright-core'
import { mkdtempSync, cpSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
import { tmpdir } from 'node:os'
import { createServer } from 'node:http'
import { createServer as secureServer } from 'node:https'
import {tlsFixture} from './local-tls.mjs'
import { once } from 'node:events'
import { testChrome } from '../scripts/cache.mjs'
const tlsTest=process.argv.includes('--tls')
const path = mkdtempSync(resolve(tmpdir(), 'aegis-guard-'))
cpSync('release/Guard', path, { recursive: true })
const manifest = JSON.parse(readFileSync(path + '/manifest.json'))
manifest.permissions.push(...manifest.optional_permissions)
manifest.host_permissions = manifest.optional_host_permissions
delete manifest.optional_host_permissions
delete manifest.optional_permissions
writeFileSync(path + '/manifest.json', JSON.stringify(manifest))
const ctx = await chromium.launchPersistentContext('', {
  headless: true,
  ignoreHTTPSErrors:true,
  executablePath: testChrome,
  args: [...(tlsTest?['--enable-features=WebRequestSecurityInfo']:['--disable-features=WebRequestSecurityInfo']),'--disable-extensions-except=' + path, '--load-extension=' + path],
})
const secure=secureServer(tlsFixture(),(req,res)=>res.end('Local certificate test'))
secure.listen(0,'127.0.0.1')
await once(secure,'listening')
const mock = createServer((req, res) => {
  if(req.url==='/chain') res.writeHead(302,{Location:'/start?marker=never-record-this'}).end()
  else if (req.url.startsWith('/start')) res.writeHead(302, { Location: '/destination' }).end()
  else res.writeHead(200, { 'Content-Type': 'text/html' }).end('<p>Controlled destination</p>')
})
mock.listen(0, '127.0.0.1')
await once(mock, 'listening')
try {
  const worker = ctx.serviceWorkers()[0] || (await ctx.waitForEvent('serviceworker', { timeout: 10000 }))
  const page = await ctx.newPage()
  await page.bringToFront()
  assert.ok(await worker.evaluate(() => chrome.webNavigation.onCommitted.hasListeners()))
  await page.route('**/*', (route) =>
    route.fulfill({ status: 200, contentType: 'text/html', body: '<title>Controlled fixture</title>' }),
  )
  const badge = async () =>
    worker.evaluate(async () => {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
      return chrome.action.getBadgeText({ tabId: tab.id })
    })
  await page.goto('https://paypal.com.attacker.example/')
  await page.waitForTimeout(900)
  assert.equal(await badge(), '!')
  await page.goto('https://ordinary.example/')
  await page.waitForTimeout(900)
  assert.equal(await badge(), '')
  const popup = await ctx.newPage()
  await popup.goto(new URL('popup.html', worker.url()).href)
  await page.bringToFront()
  await page.setContent(
    '<form method="get" action="http://elsewhere.example/"><input type="password" value="fixture-should-remain-local"></form>',
  )
  await popup.evaluate(() => document.getElementById('inspect').click())
  await popup.waitForFunction(() => document.getElementById('forms').textContent.length > 0)
  const flags = await popup.locator('#forms').textContent()
  assert.match(flags, /lacks HTTPS/)
  assert.match(flags, /different origin/)
  assert.match(flags, /place details in the address/)
  assert.doesNotMatch(flags, /fixture-should-remain-local|elsewhere/)
  await page.goto('https://example.org/')
  await page.setContent('<title>Library</title><form><input type="password" value="fixture-should-remain-local"></form>')
  await popup.evaluate(() => document.getElementById('inspect-page').click())
  await popup.waitForFunction(() => /inconclusive|Suspicious|Unable/.test(document.getElementById('page-result').textContent))
  const verdict = await popup.locator('#page-result').textContent()
  assert.match(verdict, /inconclusive|Suspicious/)
  assert.doesNotMatch(verdict, /fixture-should-remain-local|Library/)
  await page.unroute('**/*')
  await page.goto('http://127.0.0.1:' + mock.address().port + '/chain')
  await page.waitForTimeout(800)
  const stored = await worker.evaluate(() => chrome.storage.session.get(null))
  const route = Object.entries(stored).find(([key]) => key.startsWith('route'))?.[1]
  assert.equal(route?.hops,2)
  assert.ok(route?.server && route?.earlier, 'Expected original and final address check')
  assert.doesNotMatch(JSON.stringify(stored), /never-record-this|127\.0\.0\.1/)
  await popup.evaluate(() => document.getElementById('refresh').click())
  await popup.waitForFunction(
    () => document.getElementById('redirect').textContent.includes('Server redirect'),
    undefined,
    { timeout: 4000 },
  )
  await page.goto('https://127.0.0.1:'+secure.address().port+'/')
  await page.waitForTimeout(700)
  await popup.evaluate(()=>document.getElementById('refresh').click())
  if(tlsTest){
  await popup.waitForFunction(()=>document.getElementById('tls').textContent.includes('fingerprint'),undefined,{timeout:4000})
  const tls=await popup.locator('#tls').textContent()
  assert.match(tls,/SHA-256 fingerprint [0-9a-fA-F:]{64,}/)
  assert.doesNotMatch(tls,/127\.0\.0\.1/)
  console.log('Two redirect responses and local TLS certificate verified.')
  assert.match(tls,/Broken connection/)
  }else{
    await popup.waitForFunction(()=>document.getElementById('tls').textContent.includes('No recent certificate'),undefined,{timeout:4000})
    console.log('Certificate unavailable fallback verified.')
  }
  await page.goto('about:blank')
  await page.waitForTimeout(400)
  assert.ok(
    !Object.keys(await worker.evaluate(() => chrome.storage.session.get(null))).some((k) =>
      k.startsWith('route'),
    ),
  )
  console.log('Guard flagged a simulated deceptive navigation and cleared the badge on the next visit.')
} finally {
  secure.close()
  mock.close()
  await ctx.close()
}
