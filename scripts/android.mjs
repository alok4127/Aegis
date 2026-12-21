import { execFileSync } from 'node:child_process'
import {
  mkdirSync,
  copyFileSync,
  readFileSync,
  writeFileSync,
  readdirSync,
  mkdtempSync,
  rmSync,
} from 'node:fs'
import { resolve, sep } from 'node:path'
import { realpathSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { zipSync, unzipSync } from 'fflate'
import { androidCache as root } from './cache.mjs'
const signed = process.argv.includes('--signed')
const output = signed ? 'release/Aegis-signed.apk' : 'release/Aegis-test.apk'
if (signed) {
  if (!process.env.AEGIS_KEYSTORE || !process.env.AEGIS_SIGNING_PASSWORD || !process.env.AEGIS_KEY_ALIAS)
    throw Error('Supply an external PKCS12 keystore, alias and password for a signed build.')
  const file = realpathSync(process.env.AEGIS_KEYSTORE)
  if (file.toLowerCase().startsWith((realpathSync(resolve('.')) + sep).toLowerCase()))
    throw Error('Keep signing keys outside the source directory.')
}
const dir = mkdtempSync(root + 'build-') + '/'
const run = (tool, ...args) => execFileSync(tool, args, { stdio: 'inherit', windowsHide: true })
const java = 'mobile/android/'
mkdirSync(dir + 'res/drawable', { recursive: true })
mkdirSync(dir + 'classes')
copyFileSync('dist/icon192.png', dir + 'res/drawable/aegis.png')
const aapt = root + 'aapt2.exe'
run(aapt, 'compile', '--dir', dir + 'res', '-o', dir + 'res.zip')
run(
  aapt,
  'link',
  '-I',
  root + 'android.jar',
  '--manifest',
  java + 'AndroidManifest.xml',
  '-o',
  dir + 'base.apk',
  dir + 'res.zip',
)
run(
  'javac',
  '-Xlint:deprecation',
  '-encoding',
  'UTF-8',
  '--release',
  '11',
  '-cp',
  root + 'android.jar',
  '-d',
  dir + 'classes',
  java + 'MainActivity.java',
  java + 'OfflinePolicy.java',
  java + 'NotificationGuard.java',
)
run('jar', 'cf', dir + 'classes.jar', '-C', dir + 'classes', '.')
run(
  'java',
  '-cp',
  root + 'r8.jar',
  'com.android.tools.r8.D8',
  '--min-api',
  '28',
  '--output',
  dir,
  dir + 'classes.jar',
)
const files = unzipSync(readFileSync(dir + 'base.apk'))
files['classes.dex'] = readFileSync(dir + 'classes.dex')
for (const file of readdirSync('dist', { recursive: true })) {
  const asset = file.replaceAll('\\', '/')
  if (
    !/^(assets\/|models\/|runtime\/|index.html$|aegis.svg$|inference.js$|THIRD-PARTY.txt$)/.test(asset)
  )
    continue
  files['assets/' + asset] = readFileSync('dist/' + file)
}
// Store the table first. Its 30-byte ZIP header plus 14-byte name give a 4-byte aligned offset.
const table = files['resources.arsc']
delete files['resources.arsc']
writeFileSync(
  dir + 'unsigned.apk',
  zipSync({ 'resources.arsc': [table, { level: 0 }], ...files }, { level: 1 }),
)
const key = signed ? realpathSync(process.env.AEGIS_KEYSTORE) : dir + 'test.p12'
if (!signed) process.env.AEGIS_TEST_PASS = randomBytes(22).toString('hex')
try {
  if (!signed)
    run(
      'keytool',
      '-genkeypair',
      '-storetype',
      'PKCS12',
      '-keystore',
      key,
      '-storepass:env',
      'AEGIS_TEST_PASS',
      '-alias',
      'test',
      '-keyalg',
      'RSA',
      '-keysize',
      '2048',
      '-dname',
      'CN=Aegis Local Test',
      '-validity',
      '365',
    )
  run(
    'java',
    '-cp',
    root + 'apksig.jar',
    java + 'Sign.java',
    key,
    dir + 'unsigned.apk',
    dir + 'verified.apk',
    signed ? 'signed' : 'test',
  )
} finally {
  if (!signed) rmSync(key, { force: true })
}
run(aapt, 'dump', 'badging', dir + 'verified.apk')
const header = readFileSync(dir + 'verified.apk').subarray(0, 44)
if (
  header.toString('ascii', 30, 44) !== 'resources.arsc' ||
  header.readUInt16LE(8) !== 0 ||
  (30 + header.readUInt16LE(26) + header.readUInt16LE(28)) % 4 !== 0
)
  throw Error('APK resource alignment check failed')
copyFileSync(dir + 'verified.apk', output)
console.log('Resource storage and alignment verified', output)
