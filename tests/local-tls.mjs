import { existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
export function tlsFixture() {
  const exe =
    ['C:/Program Files/Git/mingw64/bin/openssl.exe', 'C:/Program Files/Git/usr/bin/openssl.exe'].find(
      existsSync,
    ) || 'openssl'
  const data = execFileSync(
    exe,
    [
      'req',
      '-x509',
      '-newkey',
      'rsa:2048',
      '-nodes',
      '-subj',
      '/CN=localhost',
      '-addext',
      'subjectAltName=DNS:localhost,DNS:cert.example',
      '-addext',
      'basicConstraints=CA:FALSE',
      '-days',
      '1',
      '-keyout',
      '-',
      '-out',
      '-',
    ],
    { stdio: 'pipe', windowsHide: true },
  ).toString()
  const split = data.indexOf('-----BEGIN CERTIFICATE')
  if (split < 1) throw Error('Certificate generation failed')
  return { key: data.slice(0, split), cert: data.slice(split) }
}
