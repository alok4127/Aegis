import { reviewCertificate } from './certificate.mjs'
import http from 'node:http'
import { createReadStream, statSync } from 'node:fs'
import { extname } from 'node:path'
import { execFile } from 'node:child_process'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { mkdirSync } from 'node:fs'
import { accounts } from './accounts.mjs'
const port = Number(process.env.AEGIS_PORT || 4175)
const local = 'http://127.0.0.1:' + port
const address = process.env.AEGIS_ORIGIN || local
const host = new URL(address)
if (
  address !== local &&
  (host.protocol !== 'https:' ||
    host.origin !== address ||
    (process.env.AEGIS_REGISTRATION || '').length < 24)
)
  throw Error(
    'Hosted mode requires an exact HTTPS origin and a private registration code of at least 24 characters.',
  )
const origin = address + '/'
let service
function accountService() {
  if (!service) {
    const path =
      process.env.AEGIS_DATABASE || join(homedir(), 'AppData', 'Local', 'Aegis', 'accounts.sqlite')
    if (!process.env.AEGIS_DATABASE)
      mkdirSync(join(homedir(), 'AppData', 'Local', 'Aegis'), { recursive: true, mode: 0o700 })
    service = accounts({ path, origin: address })
  }
  return service
}
const mime = {
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.html': 'text/html; charset=utf-8',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
  '.wasm': 'application/wasm',
  '.zip': 'application/zip',
}
function open() {
  if (process.argv.includes('--open') && process.platform === 'win32') execFile('explorer.exe', [origin + 'index.html'])
}
let update,
  updatedAt = 0
async function warningUpdate(req, res) {
  const h = req.headers
  res.setHeader('Cache-Control', 'no-store')
  if (
    address !== local ||
    req.method !== 'POST' ||
    h.origin !== address ||
    h.host !== host.host ||
    h['x-aegis'] !== '1' ||
    h['content-type'] !== 'application/json' ||
    h['content-length'] !== '2'
  ) {
    res.writeHead(403).end()
    return
  }
  try {
    let raw = ''
    for await (const chunk of req) raw += chunk.toString()
    if (raw !== '{}') {
      res.writeHead(400).end()
      return
    }
    if (!update || Date.now() - updatedAt > 300000) {
      updatedAt = Date.now()
      update = import('./refresh-feed.mjs').then((m) => m.loadLists()).then(JSON.stringify)
    }
    const body = await update
    res
      .writeHead(200, { 'Content-Type': 'application/json', 'X-Content-Type-Options': 'nosniff' })
      .end(body)
  } catch {
    res.writeHead(503).end()
  }
}
const server = http.createServer((req, res) => {
  if(req.url==='/api/certificate'){
    void reviewCertificate(req,res,address===local?local:null)
    return
  }
  if (req.url === '/api/warning-update') {
    void warningUpdate(req, res)
    return
  }
  if (req.url.startsWith('/api/')) {
    try {
      void accountService().api(req, res)
    } catch {
      res.writeHead(503, { 'Cache-Control': 'no-store' }).end()
    }
    return
  }
  const path = req.url === '/' ? 'index.html' : req.url.slice(1)
  if (
    req.headers.host !== host.host ||
    !['HEAD', 'GET'].includes(req.method) ||
    !/^(?:(?:assets|models|runtime)\/)?[a-zA-Z0-9_.-]+$/.test(path) ||
    path.includes('..')
  ) {
    res.writeHead(403).end()
    return
  }
  const file = 'dist/' + path,
    stat = statSync(file, { throwIfNoEntry: false })
  if (!stat?.isFile()) {
    res.writeHead(404).end()
    return
  }
  res.writeHead(200, {
    'Content-Type': mime[extname(file)] || 'application/octet-stream',
    'Content-Length': stat.size,
    'Cache-Control': 'no-cache',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
    'Permissions-Policy': 'geolocation=(), microphone=(), camera=()',
    'X-Aegis-Preview': 'local',
  })
  if (req.method === 'HEAD') {
    res.end()
    return
  }
  createReadStream(file)
    .on('error', () => res.destroy())
    .pipe(res)
})
server.on('error', async (err) => {
  if (err.code === 'EADDRINUSE') {
    try {
      const res = await fetch(origin, {
        method: 'HEAD',
        redirect: 'error',
        signal: AbortSignal.timeout(1500),
      })
      if (res.ok && res.headers.get('X-Aegis-Preview') === 'local') {
        open()
        return
      }
    } catch {
      /* Leave other applications on this port alone. */
    }
    console.log('Port 4175 is occupied. Check your running Aegis preview.')
    process.exitCode = 1
    return
  }
  throw err
})
server.requestTimeout = 30000
server.headersTimeout = 15000
server.listen(port, '127.0.0.1', () => {
  console.log(origin)
  open()
})
