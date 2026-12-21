import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { installVerified } from '../scripts/verified-file.mjs'

test('an unverified artifact cannot replace an installed file or leave partial data', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'aegis-pin-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const path = join(dir, 'model')
  const pin = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
  await installVerified(path, Buffer.from('abc'), pin)
  await assert.rejects(installVerified(path, Buffer.from('altered'), pin), /SHA-256/)
  assert.equal(await readFile(path, 'utf8'), 'abc')
  assert.deepEqual(await readdir(dir), ['model'])
})
