import {
  createHash,
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
  sign,
  verify,
} from 'node:crypto'
import { createReadStream, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { resolve, sep } from 'node:path'
import assert from 'node:assert/strict'

const inputs = [
  'Aegis.html',
  'release/Aegis-server.zip',
  'release/Aegis-test.apk',
  'release/Aegis-iOS-source.zip',
  'release/Aegis-Guard.zip',
]
const output = 'release/Aegis-integrity.json'
const fingerprint = (key) =>
  createHash('sha256')
    .update(key.export({ format: 'der', type: 'spki' }))
    .digest('hex')
const payload = async () => {
  const hashes = {}
  for (const file of inputs) {
    const digest = createHash('sha256')
    for await (const bytes of createReadStream(file)) digest.update(bytes)
    hashes[file] = digest.digest('hex')
  }
  return JSON.stringify({ version: JSON.parse(readFileSync('package.json', 'utf8')).version, hashes })
}
const action = process.argv[2]
let pin = process.argv[3]
if (action === 'sign') {
  const path = process.env.AEGIS_RELEASE_KEY
  if (
    path &&
    realpathSync(path)
      .toLowerCase()
      .startsWith(realpathSync(resolve('.')).toLowerCase() + sep)
  )
    throw Error('Store the release key outside the project.')
  const privateKey = path
    ? createPrivateKey({ key: readFileSync(path), passphrase: process.env.AEGIS_RELEASE_PASSWORD })
    : generateKeyPairSync('ed25519').privateKey
  assert.equal(privateKey.asymmetricKeyType, 'ed25519')
  const publicKey = createPublicKey(privateKey)
  const content = await payload()
  pin = fingerprint(publicKey)
  const manifest = {
    payload: JSON.parse(content),
    publicKey: publicKey.export({ format: 'pem', type: 'spki' }),
    signature: sign(null, Buffer.from(content), privateKey).toString('base64'),
  }
  writeFileSync(output, JSON.stringify(manifest, null, 2) + '\n')
  console.log(
    path ? 'Configured signing key.' : 'One-time local build key. Keep the fingerprint separately.',
  )
} else if (action !== 'verify') throw Error('Expected sign or verify.')
assert.match(pin || '', /^[a-f0-9]{64}$/, 'Provide the separately saved public-key fingerprint.')
const manifest = JSON.parse(readFileSync(output, 'utf8'))
const key = createPublicKey(manifest.publicKey)
assert.equal(key.asymmetricKeyType, 'ed25519')
assert.equal(fingerprint(key), pin, 'Signing key mismatch')
assert.ok(
  verify(
    null,
    Buffer.from(JSON.stringify(manifest.payload)),
    key,
    Buffer.from(manifest.signature, 'base64'),
  ),
  'Invalid signature',
)
assert.deepEqual(manifest.payload, JSON.parse(await payload()), 'Release contents differ')
console.log('Verified five artifacts. Key fingerprint ' + pin)
