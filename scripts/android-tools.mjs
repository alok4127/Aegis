import { mkdir, writeFile } from 'node:fs/promises'
import { unzipSync } from 'fflate'
import { createHash } from 'node:crypto'
const base = 'https://dl.google.com/dl/android/maven2/com/android/tools/'
import { androidCache as dir } from './cache.mjs'
await mkdir(dir, { recursive: true })
for (const [name, path] of Object.entries({
  aapt2: 'build/aapt2/8.9.1-12782657/aapt2-8.9.1-12782657-windows.jar',
  r8: 'r8/8.9.35/r8-8.9.35.jar',
  apksig: 'build/apksig/8.9.1/apksig-8.9.1.jar',
  android:
    'https://repo.maven.apache.org/maven2/org/robolectric/android-all/15-robolectric-12650502/android-all-15-robolectric-12650502.jar',
})) {
  const url = path.startsWith('https:') ? path : base + path
  const r = await fetch(url)
  if (!r.ok) throw Error(r.status)
  const b = Buffer.from(await r.arrayBuffer())
  const sum = await fetch(url + '.sha1')
  if (!sum.ok || createHash('sha1').update(b).digest('hex') !== (await sum.text()).trim())
    throw Error('Checksum ' + name)
  console.log(name, createHash('sha256').update(b).digest('hex'))
  if (name === 'aapt2') await writeFile(dir + 'aapt2.exe', unzipSync(b)['aapt2.exe'])
  else await writeFile(dir + name + '.jar', b)
}
