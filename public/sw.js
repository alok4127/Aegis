// Never cache shared content. A random, single-use handle joins the launch to its POST.
const inbox = new Map()
const version = 'aegis-shell-BUILD_ID'
const assets = ['/']
const pack = {}
const packCache = 'aegis-models-' + 'PACK_ID'
let installing
const entries = Object.entries(pack)
const total = entries.reduce((n, [, file]) => n + file.size, 0)
async function info() {
  const cache = await caches.open(packCache)
  const paths = new Set((await cache.keys()).map((key) => new URL(key.url).pathname))
  const bytes = entries.reduce((sum, [path, meta]) => sum + (paths.has(path) ? meta.size : 0), 0)
  const saved = entries.filter(([path])=>paths.has(path)).map(([path])=>path)
  return { bytes, total, saved, active: !!installing }
}
async function models(action, port) {
  let controller
  let error
  try {
    if (action === 'cancel') installing?.abort()
    if (action === 'remove' || action === 'prepare') {
      if (installing) throw Error('busy')
      controller = new AbortController()
      installing = controller
      if (action === 'remove') await caches.delete(packCache)
      else {
        const cache = await caches.open(packCache)
        for (const [path, file] of entries) {
          controller.signal.throwIfAborted()
          if (await cache.match(path)) continue
          port.postMessage({ ...(await info()), current: path.split('/').pop() })
          const response = await fetch(path, {
            integrity: file.integrity,
            signal: controller.signal,
            cache: 'no-store',
            redirect: 'error',
          })
          if (!response.ok) throw Error()
          controller.signal.throwIfAborted()
          await cache.put(path, response)
        }
      }
    }
  } catch (err) {
    error =
      err.name === 'AbortError'
        ? 'Paused. You can resume with the files already saved.'
        : err.message === 'busy'
          ? 'Another tab is managing offline files.'
          : 'Could not save all files. Check available space and the local server, then resume.'
  } finally {
    if (controller && installing === controller) installing = undefined
    try {
      port.postMessage({ ...(await info()), error, done: true })
    } catch {
      port.postMessage({ done: true, error: 'Offline storage is unavailable in this browser.' })
    }
  }
}
self.addEventListener('install', (e) =>
  e.waitUntil(
    caches
      .open(version)
      .then((c) => c.addAll(assets))
      .then(() => self.skipWaiting()),
  ),
)
self.addEventListener('activate', (e) =>
  e.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (
          (key.startsWith('aegis-shell-') && key !== version) ||
          (key.startsWith('aegis-models-') && key !== packCache)
        )
          await caches.delete(key)
      await self.clients.claim()
    })(),
  ),
)
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (url.origin !== self.location.origin) return
  // The shell must follow the running desktop build. Keep the installed version for offline use.
  if (e.request.mode === 'navigate' && !url.search && (url.pathname === '/' || url.pathname === '/index.html')) {
    e.respondWith((async () => {
      try {
        const response = await fetch(e.request, { cache: 'no-store' })
        if (response.ok) return response
        return (await (await caches.open(version)).match('/')) || response
      } catch {
        return (await (await caches.open(version)).match('/')) || Response.error()
      }
    })())
    return
  }
  if (e.request.method === 'POST' && url.pathname === '/receive') {
    e.respondWith(
      (async () => {
        const key = crypto.randomUUID()
        try {
          const data = await e.request.formData()
          const file = data.get('file')
          const text =
            [data.get('text'), data.get('url')].filter(Boolean).join('\n') ||
            String(data.get('title') || '')
          if (text.length > 10000 || file?.size > 41943040 || inbox.size >= 4) throw Error()
          inbox.set(key, { file, text })
        } catch {
          if (inbox.size < 5) inbox.set(key, { error: 'Shared data could not be read or is too large.' })
        }
        setTimeout(() => inbox.delete(key), 45000)
        return Response.redirect('/#share=' + key, 303)
      })(),
    )
  } else if (
    e.request.method === 'GET' &&
    !url.search &&
    (assets.includes(url.pathname) || Object.hasOwn(pack, url.pathname))
  ) {
    e.respondWith(
      (async () => {
        const file = pack[url.pathname]
        const cache = await caches.open(file ? packCache : version)
        const hit = await cache.match(e.request)
        if (hit) return hit
        if (file) return fetch(e.request, { integrity: file.integrity, redirect: 'error' })
        const res = await fetch(e.request)
        if (res.ok && !res.redirected) await cache.put(e.request, res.clone()).catch(() => {})
        return res
      })(),
    )
  }
})
self.addEventListener('message', (e) => {
  if (e.origin !== self.location.origin || !e.source?.url || new URL(e.source.url).origin !== self.location.origin) return
  if (e.data?.models && e.ports[0]) {
    e.waitUntil(models(e.data.models, e.ports[0]))
    return
  }
  const key = e.data?.key
  if (!key || !e.ports[0]) return
  const data = inbox.get(key)
  inbox.delete(key)
  e.ports[0].postMessage(data || { error: 'This share expired. Please share again.' })
})
