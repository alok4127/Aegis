import { build } from 'esbuild'
import {
  readFileSync as read,
  writeFileSync as write,
  copyFileSync as copy,
  mkdirSync as mkdir,
  readdirSync,
  existsSync,
} from 'node:fs'
import { createHash } from 'node:crypto'
import { zipSync } from 'fflate'
import { chromium } from 'playwright-core'
const out = 'release/Guard/'
const webOnly = process.argv.includes('--web-only')
if (!webOnly) mkdir(out, { recursive: true })
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome' })
try {
  const p = await browser.newPage()
  const svg = read('public/aegis.svg').toString('base64')
  for (const size of [128, 192, 512]) {
    if (webOnly && size === 128) continue
    const image = await p.evaluate(
      async ({ svg, size }) => {
        const img = new Image()
        img.src = 'data:image/svg+xml;base64,' + svg
        await img.decode()
        const c = document.createElement('canvas')
        c.width = size
        c.height = size
        const ctx = c.getContext('2d')
        ctx.fillStyle = '#fcfcfc'
        ctx.fillRect(0, 0, size, size)
        ctx.drawImage(img, size * 0.14, size * 0.1, size * 0.72, size * 0.8)
        return c.toDataURL().split(',')[1]
      },
      { svg, size },
    )
    write(size === 128 ? out + 'icon.png' : 'dist/icon' + size + '.png', Buffer.from(image, 'base64'))
  }
} finally {
  await browser.close()
}
if (webOnly) {
  if (existsSync('release/Aegis-Guard.zip')) copy('release/Aegis-Guard.zip', 'dist/Aegis-Guard.zip')
} else {
await build({
  entryPoints: ['extension/background.ts', 'extension/popup.ts'],
  bundle: true,
  outdir: out,
  minify: true,
  target: 'chrome120',
  format: 'iife',
})
for (const name of ['manifest.json', 'popup.html']) copy('extension/' + name, out + name)
copy('dist/THIRD-PARTY.txt', out + 'THIRD-PARTY.txt')
const zip = zipSync(
  Object.fromEntries(
    ['manifest.json', 'popup.html', 'icon.png', 'popup.js', 'background.js', 'THIRD-PARTY.txt'].map(
      (n) => [n, read(out + n)],
    ),
  ),
)
write('dist/Aegis-Guard.zip', zip)
write('release/Aegis-Guard.zip', zip)
const ios = Object.fromEntries(
  readdirSync('mobile/ios')
    .filter((n) => n.endsWith('.swift') || n === 'project.yml' || n === 'check-build.sh')
    .map((n) => [n, read('mobile/ios/' + n)]),
)
write(
  'release/Aegis-iOS-source.zip',
  zipSync({ ...ios, 'Aegis.html': read('Aegis.html'), 'README.md': read('mobile/ios/README.md') }),
)
}
const assets = [
  '/',
  '/aegis.svg',
  '/manifest.webmanifest',
  '/icon192.png',
  '/icon512.png',
  ...readdirSync('dist/assets').filter(n=>!n.endsWith('.bin')).map((n) => '/assets/' + n),
]
const pack = {}
for (const path of [
  '/inference.js',
  '/models/image.onnx',
  '/models/text.onnx',
  '/models/voice.onnx',
  '/models/transcript.onnx',
  '/models/vocab.txt',
  ...readdirSync('dist/runtime').map((n) => '/runtime/' + n),
]) {
  const contents = read('dist' + path)
  pack[path] = {
    size: contents.length,
    integrity: 'sha256-' + createHash('sha256').update(contents).digest('base64'),
  }
}
const sw = read('public/sw.js', 'utf8')
  .replace('PACK_ID', createHash('sha256').update(JSON.stringify(pack)).digest('hex').slice(0, 16))
  .replace('const pack = {}', () => 'const pack = ' + JSON.stringify(pack))
  .replace(/const assets\s*=.*$/m, () => 'const assets = ' + JSON.stringify(assets))
write('dist/sw.js', sw.replace('BUILD_ID', createHash('sha256').update(sw).digest('hex').slice(0, 16)))
