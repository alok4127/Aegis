// Produce a double-clickable offline copy from the same Vite production build.
import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'

const read = (asset) => readFileSync('dist' + asset, 'utf8')
const data = (asset, mime) =>
  'data:' + mime + ';base64,' + readFileSync('dist' + asset).toString('base64')
const icon = data('/aegis.svg', 'image/svg+xml')
const packages = [
  'react',
  'react-dom',
  'scheduler',
  'jsqr',
  'exifr',
  'fflate',
  'tesseract.js-core',
  'tldts',
  'tldts-core',
  '@contentauth/c2pa-web',
  '@contentauth/c2pa-utilities',
  '@contentauth/c2pa-wasm',
  '@contentauth/c2pa-types',
  'lucide-react',
  '@fontsource-variable/inter',
]
const notices =
  packages
    .map((name) => name + '\n' + readFileSync('node_modules/' + name + '/LICENSE', 'utf8'))
    .join('\n\n') +
  '\n\nTesseract.js\n' +
  readFileSync('node_modules/tesseract.js/LICENSE.md', 'utf8') +
  '\n' +
  readFileSync('MODEL-NOTICES.md', 'utf8')
writeFileSync('dist/THIRD-PARTY.txt', notices + '\n' + readFileSync('ONNXRUNTIME-LICENSE.txt', 'utf8'))
let html = read('/index.html')
const scriptTag = html.match(/<script [^>]*src="(\/assets\/[^"]+\.js)"><\/script>/)
const styleTag = html.match(/<link rel="stylesheet" [^>]*href="(\/assets\/[^"]+\.css)"[^>]*>/)
if (!scriptTag || !styleTag) throw Error('Unexpected Vite output')
const js = read(scriptTag[1])
  .replaceAll('/aegis.svg', icon)
  .replace(/<\/script/gi, '<\\/script')
const css = read(styleTag[1]).replace(
  /url\(["']?(\/assets\/[^)'" ]+\.woff2)["']?\)/g,
  (_, font) => 'url(' + data(font, 'font/woff2') + ')',
)
const hash = createHash('sha256').update(js).digest('base64')
html = html
  .replace(/<link rel="manifest"[^>]+>/, '')
  .replace(
    "default-src 'self'; script-src 'self'",
    "default-src 'none'; font-src data:; script-src 'sha256-" + hash + "'",
  )
  .replace("connect-src 'self'", "connect-src 'none'")
  .replace('/aegis.svg', icon)
  .replace(styleTag[0], () => '<style>' + css + '</style>')
  .replace(scriptTag[0], () => '<script type="module">' + js + '</script>')
writeFileSync('Aegis.html', html + '\n<!--\n' + notices.replaceAll('-->', '-- >') + '\n-->\n')
console.log('Wrote Aegis.html')
