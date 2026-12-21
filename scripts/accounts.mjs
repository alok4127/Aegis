import { factors } from './factors.mjs'
import { DatabaseSync } from 'node:sqlite'
import { randomBytes, createHash } from 'node:crypto'
import { billing } from './billing.mjs'

const random = (n = 16) => randomBytes(n).toString('hex')
const digest = (v) => createHash('sha256').update(v).digest('hex')
class ClientError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}
function requireThat(ok, message = 'Invalid request.', status = 400) {
  if (!ok) throw new ClientError(status, message)
}

export function accounts({
  path,
  origin,
  env = process.env,
  provider = billing(origin, env),
  clock = Date.now,
}) {
  const db = new DatabaseSync(path)
  db.exec(
    'PRAGMA foreign_keys=ON;PRAGMA secure_delete=ON;PRAGMA busy_timeout=3000;' +
      'CREATE TABLE IF NOT EXISTS accounts (id TEXT PRIMARY KEY, auth TEXT UNIQUE NOT NULL, rev INTEGER DEFAULT 0, box TEXT, customer TEXT);' +
      'CREATE TABLE IF NOT EXISTS circles (owner TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE, invite TEXT UNIQUE, expires INTEGER);' +
      'CREATE TABLE IF NOT EXISTS members (id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE, owner TEXT NOT NULL REFERENCES circles(owner) ON DELETE CASCADE);' +
      'CREATE TABLE IF NOT EXISTS notices (id INTEGER PRIMARY KEY, owner TEXT REFERENCES circles(owner) ON DELETE CASCADE, author TEXT REFERENCES members(id) ON DELETE CASCADE, card TEXT NOT NULL, expires INTEGER NOT NULL)',
  )
  const get = (sql, ...args) => db.prepare(sql).get(...args)
  db.exec(
    'CREATE TABLE IF NOT EXISTS patterns (id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE, category TEXT NOT NULL, channel TEXT NOT NULL, expires INTEGER NOT NULL)',
  )
  const run = (sql, ...args) => db.prepare(sql).run(...args)
  db.exec(
    'CREATE TABLE IF NOT EXISTS teams (owner TEXT PRIMARY KEY REFERENCES circles(owner) ON DELETE CASCADE);' +
      'CREATE TABLE IF NOT EXISTS team_reports (id TEXT PRIMARY KEY REFERENCES members(id) ON DELETE CASCADE, owner TEXT REFERENCES teams(owner) ON DELETE CASCADE,category TEXT NOT NULL,expires INTEGER NOT NULL)',
  )
  const factor=factors(db,clock,limit,requireThat)
  function purge(now) {
    factor.purge(now)
    run('DELETE FROM notices WHERE expires<=?', now)
    run('DELETE FROM patterns WHERE expires<=?', now)
    run('DELETE FROM team_reports WHERE expires<=?', now)
    run('UPDATE circles SET invite=NULL,expires=NULL WHERE expires<=?', now)
  }
  purge(clock())
  const cleanup = setInterval(() => {
    try {
      purge(clock())
    } catch {
      console.warn('Aegis expiry maintenance failed. Check database access.')
    }
  }, 60000).unref()
  const ownerFor = (id) => get('SELECT owner FROM members WHERE id=?', id)?.owner
  const hosted = origin.startsWith('https://')
  const rate = new Map()
  function limit(key, max) {
    const now = clock()
    for (const [k, v] of rate) if (v.until <= now) rate.delete(k)
    const item = rate.get(key) ?? { until: now + 60000, count: 0 }
    requireThat(++item.count <= max, 'Too many requests. Please wait a minute.', 429)
    rate.set(key, item)
  }
  function profile(id) {
    const row = get('SELECT rev,box IS NOT NULL AS saved FROM accounts WHERE id=?', id)
    const owner = ownerFor(id)
    const work = owner && !!get('SELECT owner FROM teams WHERE owner=?', owner)
    const group = owner
      ? {
          owner,
          work,
          ownReport: work
            ? (get('SELECT category,expires FROM team_reports WHERE id=? AND expires>?', id, clock()) ??
              null)
            : null,
          totals:
            work && owner === id
              ? db
                  .prepare(
                    'SELECT category,count(*) AS total FROM team_reports WHERE owner=? AND expires>? GROUP BY category HAVING count(*)>=3 ORDER BY total DESC',
                  )
                  .all(owner, clock())
              : [],
          members: db
            .prepare('SELECT id FROM members WHERE owner=? ORDER BY rowid')
            .all(owner)
            .map((m) => m.id),
          notices: db
            .prepare(
              'SELECT author,card,expires FROM notices WHERE owner=? AND expires>? ORDER BY id DESC LIMIT 10',
            )
            .all(owner, clock()),
        }
      : null
    const pattern =
      get('SELECT category,channel,expires FROM patterns WHERE id=? AND expires>?', id, clock()) ?? null
    return { id, mfa:factor.enabled(id), rev: row.rev, saved: !!row.saved, group, billing: provider.mode, pattern }
  }
  const billingBusy = new Set()
  function handle(action, auth, data, ticket) {
    requireThat(/^[0-9a-f]{64}$/.test(auth), 'Account key required.', 401)
    const token = digest(auth)
    if (action === 'register') {
      limit('register', 12)
      if (hosted)
        requireThat(
          env.AEGIS_REGISTRATION?.length >= 24 && data.registration === env.AEGIS_REGISTRATION,
          'A valid registration code is required.',
          403,
        )
      requireThat(!get('SELECT id FROM accounts WHERE auth=?', token), 'Account already exists.', 409)
      run('INSERT INTO accounts(id,auth) VALUES (?,?)', random(), token)
    }
    const user = get('SELECT id,customer FROM accounts WHERE auth=?', token)
    requireThat(user, 'Check your account key and server.', 401)
    const { id } = user
    limit(id, 80)
    const now = clock()
    purge(now)
    const owner = ownerFor(id)
    if (action === 'signin') {
      const result = factor.signIn(id, auth, data)
      return result.challenge ? result : { ...profile(id), ...result }
    }
    if (action === 'recover') {
      factor.recover(id, data)
      return profile(id)
    }
    const result=factor.authorize(action,id,auth,ticket,data)
    if(result) return result.seed||action==='lock'?result:{...profile(id),...result}
    switch (action) {
      case 'register':
      case 'status':
        break
      case 'pattern': {
        requireThat(
          Object.keys(data).length === 2 &&
            ['call', 'message', 'email', 'website'].includes(data.channel) &&
            ['impersonation', 'deposit', 'codes', 'access', 'payment'].includes(data.category),
          'Choose a channel and pattern.',
        )
        limit('pattern-' + id, 5)
        run(
          'INSERT OR REPLACE INTO patterns VALUES (?,?,?,?)',
          id,
          data.category,
          data.channel,
          now + 30 * 86400000,
        )
        break
      }
      case 'unreport':
        run('DELETE FROM patterns WHERE id=?', id)
        break
      case 'pull':
        return get('SELECT box,rev FROM accounts WHERE id=?', id)
      case 'rotate':
      case 'push':
      case 'clear': {
        requireThat(Number.isSafeInteger(data.rev) && data.rev >= 0)
        const rotation = action === 'rotate'
        if (rotation) {
          requireThat(!billingBusy.has(id), 'Wait for the billing request to finish.', 409)
          requireThat(
            typeof data.next === 'string' && /^[a-f0-9]{64}$/.test(data.next) && data.next !== auth,
          )
          requireThat(
            !get('SELECT id FROM accounts WHERE auth=?', digest(data.next)),
            'Choose a new key.',
            409,
          )
          const current = get('SELECT rev,box IS NOT NULL as saved FROM accounts WHERE id=?', id)
          requireThat(
            current.rev === data.rev && Boolean(current.saved) === (data.box !== null),
            'History changed. Refresh before replacing your key.',
            409,
          )
        }
        if (action === 'push' || (rotation && data.box !== null))
          requireThat(
            typeof data.box === 'string' &&
              data.box.length >= 64 &&
              data.box.length <= 4200000 &&
              /^[a-f0-9]+$/.test(data.box) &&
              data.box.length % 2 === 0,
            'Invalid or oversized encrypted history.',
          )
        const change = run(
          'UPDATE accounts SET box=?,auth=?,rev=rev+1 WHERE id=? AND rev=?',
          action === 'clear' ? null : data.box,
          rotation ? digest(data.next) : token,
          id,
          data.rev,
        )
        requireThat(
          change.changes === 1,
          'Another device changed this history. Refresh and review before syncing.',
          409,
        )
        if(rotation) return {...profile(id),...factor.rotate(id,auth,data.next)}
        break
      }
      case 'teamreport': {
        requireThat(
          owner && owner === data.owner && get('SELECT owner FROM teams WHERE owner=?', owner),
          'Refresh your work circle first.',
          409,
        )
        requireThat(
          Object.keys(data).length === 2 &&
            ['impersonation', 'access', 'payment', 'codes', 'deposit'].includes(data.category),
        )
        limit('team-' + id, 5)
        run(
          'INSERT OR REPLACE INTO team_reports VALUES (?,?,?,?)',
          id,
          owner,
          data.category,
          now + 30 * 86400000,
        )
        break
      }
      case 'unteamreport':
        run('DELETE FROM team_reports WHERE id=?', id)
        break
      case 'create': {
        requireThat(!owner, 'Leave your current group first.', 409)
        run('INSERT INTO circles(owner) VALUES (?)', id)
        if (data.work === true) run('INSERT INTO teams(owner) VALUES (?)', id)
        run('INSERT INTO members(id,owner) VALUES (?,?)', id, id)
        break
      }
      case 'invite':
      case 'revoke': {
        requireThat(owner === id, 'Only the organizer can manage invitations.', 403)
        const code = action === 'invite' ? random() : null
        run(
          'UPDATE circles SET invite=?,expires=? WHERE owner=?',
          code ? digest(code) : null,
          code ? now + 900000 : null,
          id,
        )
        return { code }
      }
      case 'join': {
        limit('join-' + id, 8)
        requireThat(
          !owner && typeof data.code === 'string' && /^[a-f0-9]{32}$/.test(data.code),
          'Invalid invitation or existing group.',
          409,
        )
        const circle = get(
          'SELECT owner FROM circles WHERE invite=? AND expires>?',
          digest(data.code),
          now,
        )
        requireThat(circle, 'Invitation expired or already used.', 409)
        requireThat(
          get('SELECT count(*) AS size FROM members WHERE owner=?', circle.owner).size < 8,
          'Group is full.',
          409,
        )
        run('INSERT INTO members(id,owner) VALUES (?,?)', id, circle.owner)
        run('UPDATE circles SET invite=NULL,expires=NULL WHERE owner=?', circle.owner)
        break
      }
      case 'remove': {
        requireThat(
          owner === id && typeof data.member === 'string' && data.member !== id,
          'Only the organizer can remove members.',
          403,
        )
        requireThat(
          run('DELETE FROM members WHERE id=? AND owner=?', data.member, id).changes === 1,
          'Member unavailable.',
          404,
        )
        run('UPDATE circles SET invite=NULL,expires=NULL WHERE owner=?', id)
        break
      }
      case 'leave': {
        requireThat(owner && owner !== id, 'Organizers must close their group.', 403)
        run('DELETE FROM members WHERE id=?', id)
        break
      }
      case 'close': {
        requireThat(owner === id, 'Only the organizer can close this group.', 403)
        run('DELETE FROM circles WHERE owner=?', id)
        break
      }
      case 'notice': {
        requireThat(owner && owner === data.owner, 'Group changed. Please refresh.', 409)
        requireThat(
          ['callback', 'codes', 'payment', 'remote', 'jobs'].includes(data.card),
          'Select a predefined reminder.',
        )
        limit('send-' + id, 5)
        run(
          'INSERT INTO notices(owner,author,card,expires) VALUES (?,?,?,?)',
          owner,
          id,
          data.card,
          now + 86400000,
        )
        run(
          'DELETE FROM notices WHERE owner=? AND id NOT IN (SELECT id FROM notices WHERE owner=? ORDER BY id DESC LIMIT 10)',
          owner,
          owner,
        )
        break
      }
      case 'withdraw':
        run('DELETE FROM notices WHERE author=?', id)
        break
      case 'plan':
      case 'checkout':
      case 'portal':
      case 'delete': {
        requireThat(!billingBusy.has(id), 'A billing operation is in progress.', 409)
        billingBusy.add(id)
        return (async () => {
          try {
            if (action === 'delete') {
              requireThat(data.id === id)
              if (user.customer) {
                const plan = await provider.run('plan', user)
                requireThat(
                  plan.status === 'none',
                  'End your subscription in the billing portal before deletion.',
                  409,
                )
                await provider.erase(user)
              }
              run('DELETE FROM accounts WHERE id=?', id)
              factor.revoke(id)
              return { deleted: true }
            }
            limit('billing-' + id, 10)
            return await provider.run(action, user, (customer) =>
              run('UPDATE accounts SET customer=? WHERE id=?', customer, id),
            )
          } catch (e) {
            if (e instanceof ClientError) throw e
            throw new ClientError(503, 'Billing is unavailable. No local checks are affected.')
          } finally {
            billingBusy.delete(id)
          }
        })()
      }
      default:
        throw new ClientError(404, 'Unknown action.')
    }
    return profile(id)
  }
  const api = async (req, res) => {
    const reply = (status, data) => {
      res.writeHead(status, {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      })
      res.end(JSON.stringify(data))
    }
    try {
      requireThat(
        req.method === 'POST' &&
          req.headers.origin === origin &&
          req.headers.host === new URL(origin).host &&
          req.headers['content-type'] === 'application/json' &&
          req.headers['x-aegis'] === '1',
        'Request refused.',
        403,
      )
      limit('requests', 300)
      const action = req.url.match(/^\/api\/([a-z]+)$/)?.[1]
      requireThat(action)
      const max = action === 'push' || action === 'rotate' ? 4210000 : 2048
      const length = Number(req.headers['content-length'])
      requireThat(
        Number.isSafeInteger(length) && length > 0 && length <= max,
        'Check the request size.',
        413,
      )
      let raw = ''
      for await (const chunk of req) {
        raw += chunk.toString('utf8')
        requireThat(raw.length <= max, 'Request too large.', 413)
      }
      let data
      try {
        data = JSON.parse(raw)
      } catch {
        throw new ClientError(400, 'Invalid request.')
      }
      requireThat(data && typeof data === 'object' && !Array.isArray(data))
      const [,key='',ticket='']=req.headers.authorization?.match(/^Bearer ([a-f0-9]{64})(?:\.([a-f0-9]{64}))?$/)??[]
      if (['checkout', 'portal', 'plan', 'delete'].includes(action))
        return reply(200, await handle(action, key, data, ticket))
      // Keep all membership changes synchronous inside one transaction.
      db.exec('BEGIN IMMEDIATE')
      let result
      try {
        result = handle(action, key, data, ticket)
        db.exec('COMMIT')
      } catch (e) {
        db.exec('ROLLBACK')
        throw e
      }
      reply(200, result)
    } catch (e) {
      reply(e instanceof ClientError ? e.status : 500, {
        error: e instanceof ClientError ? e.message : 'Account service unavailable.',
      })
    }
  }
  return {
    api,
    close: () => {
      clearInterval(cleanup)
      db.close()
    },
  }
}
