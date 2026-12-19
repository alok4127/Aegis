// A customer is only created when the user explicitly requests checkout.
import { createHash } from 'node:crypto'
export function billing(origin, env = process.env, request = fetch) {
  const key = env.AEGIS_STRIPE_SECRET || ''
  const price = env.AEGIS_STRIPE_PRICE || ''
  const mode = key.startsWith('sk_test_')
    ? 'test'
    : key.startsWith('sk_live_') && env.AEGIS_LIVE_BILLING === 'enabled' && origin.startsWith('https://')
      ? 'live'
      : 'disabled'
  const enabled = mode !== 'disabled' && /^price_[A-Za-z0-9]+$/.test(price)
  async function stripe(path, params, idempotency, method) {
    const headers = { Authorization: 'Bearer ' + key }
    if (idempotency) headers['Idempotency-Key'] = createHash('sha256').update(idempotency).digest('hex')
    const res = await request('https://api.stripe.com/v1/' + path, {
      method: method ?? (params ? 'POST' : 'GET'),
      headers,
      body: params ? new URLSearchParams(params) : undefined,
      redirect: 'error',
      signal: AbortSignal.timeout(12000),
    })
    if (!res.ok) throw Error('Provider unavailable')
    return res.json()
  }
  return {
    mode: enabled ? mode : 'disabled',
    async erase(account) {
      if (!enabled || !/^cus_[A-Za-z0-9]+$/.test(account.customer)) throw Error()
      const result = await stripe('customers/' + account.customer, undefined, undefined, 'DELETE')
      if (!result.deleted) throw Error()
    },
    async run(action, account, setCustomer) {
      if (!enabled) throw Error('No billing configuration')
      const plan = await stripe('prices/' + price)
      if (
        !plan.active ||
        plan.livemode !== (mode === 'live') ||
        !plan.recurring ||
        !['month', 'year'].includes(plan.recurring.interval) ||
        plan.recurring.interval_count !== 1 ||
        !Number.isSafeInteger(plan.unit_amount) ||
        !['usd', 'eur', 'inr', 'gbp'].includes(plan.currency)
      )
        throw Error('Unsupported plan')
      let customer = account.customer
      if (!customer && action === 'checkout') {
        const result = await stripe('customers', {}, 'aegis-customer-' + account.id)
        if (!/^cus_[A-Za-z0-9]+$/.test(result.id)) throw Error('Invalid customer')
        customer = result.id
        setCustomer(customer)
      }
      const listing = customer
        ? await stripe('subscriptions?status=all&limit=100&customer=' + customer)
        : { data: [] }
      if (listing.has_more) throw Error()
      const subscriptions = listing.data
      const active = subscriptions.find((s) => !['canceled', 'incomplete_expired'].includes(s.status))
      const summary = {
        mode,
        amount: plan.unit_amount,
        currency: plan.currency,
        period: plan.recurring.interval,
        status: active?.status ?? 'none',
        cancelling: !!active?.cancel_at_period_end,
        customer: !!customer,
      }
      if (action === 'plan') return summary
      if (action === 'portal' && customer) {
        const result = await stripe('billing_portal/sessions', { customer, return_url: origin + '/' })
        if (new URL(result.url).origin !== 'https://billing.stripe.com') throw Error()
        return { url: result.url }
      }
      if (action !== 'checkout' || active) throw Error('Already subscribed')
      const existing = (await stripe('checkout/sessions?limit=100&status=open&customer=' + customer))
        .data
      const session =
        existing.find((s) => s.mode === 'subscription' && s.metadata?.plan === price) ??
        (await stripe(
          'checkout/sessions',
          {
            customer,
            mode: 'subscription',
            'line_items[0][price]': price,
            'line_items[0][quantity]': '1',
            'metadata[plan]': price,
            success_url: origin + '/',
            cancel_url: origin + '/',
          },
          'aegis-checkout-' + customer + '-' + price + '-' + Math.floor(Date.now() / 1800000),
        ))
      if (new URL(session.url).origin !== 'https://checkout.stripe.com') throw Error()
      return { url: session.url }
    },
  }
}
