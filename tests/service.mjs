import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import http from 'node:http'
import { once } from 'node:events'
import { accounts } from '../scripts/accounts.mjs'
import { billing } from '../scripts/billing.mjs'

const token = () => randomBytes(32).toString('hex')
test('service isolates accounts, enforces origin, revisions, invite expiry and role boundaries', async (t) => {
  let now = Date.now()
  const server = http.createServer()
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const origin = 'http://127.0.0.1:' + server.address().port
  const store = accounts({ path: ':memory:', origin, env: {}, clock: () => now })
  server.on('request', store.api)
  t.after(() => {
    server.close()
    store.close()
  })
  async function call(action, auth, data = {}, status = 200, from = origin) {
    const r = await fetch(origin + '/api/' + action, {
      method: 'POST',
      headers: {
        authorization: 'Bearer ' + auth,
        'content-type': 'application/json',
        'x-aegis': '1',
        origin: from,
      },
      body: JSON.stringify(data),
    })
    const result = await r.json()
    assert.equal(r.status, status, action + ' ' + (result.error || ''))
    assert.equal(r.headers.get('cache-control'), 'no-store')
    return result
  }
  const a = token(),
    b = token(),
    c = token()
  await call('register', a, {}, 403, 'https://other.invalid')
  await call('status', a, {}, 401)
  const owner = await call('register', a)
  const guest = await call('register', b)
  await call('register', c)
  const labels = { category: 'deposit', channel: 'email' }
  await call('pattern', a, { ...labels, message: 'never accept free text' }, 400)
  await call('pattern', a, { ...labels, channel: 'person' }, 400)
  assert.equal((await call('pattern', a, labels)).pattern.channel, 'email')
  assert.equal((await call('status', b)).pattern, null)
  assert.equal((await call('unreport', a)).pattern, null)
  await call('pattern', a, labels)
  now += 30 * 86400000
  assert.equal((await call('status', a)).pattern, null)
  await call('checkout', a, {}, 503)
  await call('push', a, { rev: 0, box: 'private text' }, 400)
  await call('push', a, { rev: 0, box: token() })
  await call('push', a, { rev: 0, box: token() }, 409)
  await call('rotate', a, { next: token(), rev: 1, box: null }, 409)
  await call('rotate', a, { next: token(), rev: 0, box: token() }, 409)
  await call('rotate', a, { next: b, rev: 1, box: token() }, 409)
  assert.equal((await call('pull', a)).rev, 1)
  assert.equal((await call('pull', b)).box, null)
  await call('create', a)
  const first = await call('invite', a)
  now += 901000
  await call('join', b, first, 409)
  const revoked = await call('invite', a)
  await call('revoke', a)
  await call('join', b, revoked, 409)
  const invite = await call('invite', a)
  await call('join', b, invite)
  await call('join', c, invite, 409)
  await call('invite', b, {}, 403)
  await call('close', b, {}, 403)
  await call('remove', b, { member: owner.id }, 403)
  await call('notice', b, { owner: owner.id, card: 'private message' }, 400)
  await call('notice', b, { owner: owner.id, card: 'codes' })
  assert.equal((await call('status', a)).group.notices.length, 1)
  assert.equal((await call('status', c)).group, null)
  now += 86400001
  assert.equal((await call('status', a)).group.notices.length, 0)
  await call('remove', a, { member: guest.id })
  assert.equal((await call('status', b)).group, null)
  await call('clear', a, { rev: 1 })
  await call('teamreport', a, { owner: owner.id, category: 'access' }, 409)
  await call('close', a)
  await call('create', a, { work: true })
  await call('join', b, await call('invite', a))
  await call('join', c, await call('invite', a))
  const trend = { owner: owner.id, category: 'access' }
  await call('teamreport', a, trend)
  await call('teamreport', b, trend)
  assert.deepEqual((await call('status', a)).group.totals, [])
  await call('teamreport', c, trend)
  assert.equal((await call('status', a)).group.totals[0].total, 3)
  assert.deepEqual((await call('status', c)).group.totals, [])
  await call('leave', b)
  assert.deepEqual((await call('status', a)).group.totals, [])
  await call('unteamreport', c)
  assert.equal((await call('status', c)).group.ownReport, null)
  assert.equal((await call('pull', a)).box, null)
  await call('delete', a, { id: owner.id })
  await call('status', a, {}, 401)
})
test('provider is disabled by default and live billing requires explicit HTTPS configuration', () => {
  assert.equal(billing('http://127.0.0.1', {}).mode, 'disabled')
  const env = { AEGIS_STRIPE_SECRET: 'sk_live_' + 'fixture', AEGIS_STRIPE_PRICE: 'price_example' }
  assert.equal(billing('https://sample.example', env).mode, 'disabled')
  assert.equal(billing('http://127.0.0.1', { ...env, AEGIS_LIVE_BILLING: 'enabled' }).mode, 'disabled')
})
test('simulated Stripe price, checkout, existing subscriptions and portal use server data only', async () => {
  let paid = false,
    created = 0
  const fake = async (url, options) => {
    const path = new URL(url).pathname
    assert.equal(new URL(url).origin, 'https://api.stripe.com')
    if (path === '/v1/customers') return Response.json({ id: 'cus_Test' })
    if (path.startsWith('/v1/prices/'))
      return Response.json({
        active: true,
        livemode: false,
        currency: 'inr',
        unit_amount: 10000,
        recurring: { interval: 'month', interval_count: 1 },
      })
    if (path === '/v1/subscriptions')
      return Response.json({ data: paid ? [{ status: 'active', cancel_at_period_end: true }] : [] })
    if (path === '/v1/checkout/sessions' && options.method === 'GET') return Response.json({ data: [] })
    if (path === '/v1/checkout/sessions') {
      created++
      assert.equal(options.body.get('line_items[0][price]'), 'price_Test')
      assert.equal(options.body.get('customer'), 'cus_Test')
      assert.ok(options.headers['Idempotency-Key'])
      return Response.json({ url: 'https://checkout.stripe.com/synthetic' })
    }
    if (path === '/v1/billing_portal/sessions')
      return Response.json({ url: 'https://billing.stripe.com/synthetic' })
    throw Error('Unexpected route')
  }
  const adapter = billing(
    'http://127.0.0.1:4175',
    { AEGIS_STRIPE_SECRET: 'sk_test_' + 'fixture', AEGIS_STRIPE_PRICE: 'price_Test' },
    fake,
  )
  const user = { id: token() }
  assert.equal((await adapter.run('plan', user)).status, 'none')
  await adapter.run('checkout', user, (id) => (user.customer = id))
  paid = true
  assert.equal((await adapter.run('plan', user)).status, 'active')
  assert.equal((await adapter.run('plan', user)).cancelling, true)
  await assert.rejects(adapter.run('checkout', user))
  assert.equal(created, 1)
  assert.equal(new URL((await adapter.run('portal', user)).url).origin, 'https://billing.stripe.com')
})
