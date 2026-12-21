import { mkdir } from 'node:fs/promises'
import { unzipSync } from 'fflate'
import { installVerified, verifyBytes } from './verified-file.mjs'
const checksums = {
  aapt2: '0f49ba23d1adaae58bb074b28d7de39c8a32f923c9844a743596a12d76e3bccd',
  r8: '204b2fc2b0f4e888dc0ef748b58090def1bf4185068d36abbb94841dbc7107a8',
  apksig: 'c070ed1394629d74641aa0906f60b2ffa1ee77e6366a1f93437f59717b1aeb89',
  android: '6c0670454f6fcee9f1b17aa393e81d71bf26e7e6ae7c5777ed3924b062191d5b',
}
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
  if (name === 'aapt2') {
    verifyBytes(b, checksums.aapt2)
    await installVerified(dir + 'aapt2.exe', unzipSync(b)['aapt2.exe'],
      'eac70ec5367c823a96432a1afb9f4f2bcf077148d957ed96935a5b338a1b0392')
  } else await installVerified(dir + name + '.jar', b, checksums[name])
}
