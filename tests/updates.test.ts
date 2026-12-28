import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, writeFile, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { refresh } from '../scripts/refresh-feed.mjs'
test('invalid lists never replace local data and failed builds restore the working snapshot', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'aegis-list-check-'))
  const target = join(directory, 'fixture.json')
  const original = JSON.stringify({ date: '2025-01-01T00:00:00Z', hashes: [], sources: [] })
  await writeFile(target, original)
  const rows = Array.from({ length: 1050 }, (_, i) => 'x' + i + '.example').join('\n')
  const supply =
    (data: string, age = 0) =>
    async () =>
      new Response(data, { headers: { date: new Date(Date.now() - age).toUTCString() } })
  for (const request of [
    supply('short.example'),
    supply(rows, 8 * 86400000),
    supply(rows, 25 * 3600000),
    supply(rows, -2 * 3600000),
  ]) {
    await assert.rejects(refresh({ directory, target, request }))
    assert.equal(await readFile(target, 'utf8'), original)
  }
  let builds = 0
  const options = { target, directory, request: supply(rows) }
  await assert.rejects(
    refresh({
      ...options,
      build: () => {
        if (!builds++) throw Error('synthetic failure')
      },
    }),
    /Previous list and build restored/,
  )
  assert.equal(builds, 2)
  assert.equal(await readFile(target, 'utf8'), original)
  await refresh(options)
  assert.equal(JSON.parse(await readFile(target, 'utf8')).hashes.length, 1050)
  await refresh({ ...options, rollback: true })
  assert.equal(await readFile(target, 'utf8'), original)
})
