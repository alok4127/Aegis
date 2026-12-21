import { X509Certificate } from 'node:crypto'
import { isIP } from 'node:net'
export function certificate(host, encoded, now = Date.now()) {
  if (
    typeof host !== 'string' ||
    host.length > 253 ||
    !(/^[a-z0-9.-]+$/.test(host) || isIP(host) === 6) ||
    typeof encoded !== 'string' ||
    !/^[a-zA-Z0-9+/]+={0,2}$/.test(encoded) ||
    encoded.length > 44000
  )
    throw Error()
  const der = Buffer.from(encoded, 'base64')
  if (der.toString('base64') !== encoded || der[0] !== 48) throw Error()
  const cert = new X509Certificate(der)
  if (!der.equals(cert.raw)) throw Error()
  const start = cert.validFromDate,
    end = cert.validToDate
  if (!start || !end) throw Error()
  const match = isIP(host)
    ? cert.checkIP(host)
    : cert.checkHost(host, { subject: 'never', partialWildcards: false, multiLabelWildcards: false })
  return {
    matches: !!match,
    ca: cert.ca,
    when: now < +start ? 'future' : now > +end ? 'expired' : 'current',
    from: start.toISOString(),
    to: end.toISOString(),
    fingerprint: cert.fingerprint256,
  }
}
export async function reviewCertificate(req, res, origin) {
  const h = req.headers
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  if (
    !origin ||
    req.method !== 'POST' ||
    h.origin !== origin ||
    h.host !== new URL(origin).host ||
    h['x-aegis'] !== '1' ||
    h['content-type'] !== 'application/json' ||
    !(Number(h['content-length']) <= 45000)
  ) {
    res.writeHead(403).end()
    return
  }
  try {
    let raw = ''
    for await (const part of req) {
      raw += part.toString('ascii')
      if (raw.length > 45000) throw Error()
    }
    const data = JSON.parse(raw)
    if (Object.keys(data).length !== 2) throw Error()
    const report = certificate(data.host, data.encoded)
    res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(report))
  } catch {
    res.writeHead(400).end()
  }
}
