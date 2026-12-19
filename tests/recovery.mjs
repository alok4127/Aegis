import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { DatabaseSync } from 'node:sqlite'
import { accounts } from '../scripts/accounts.mjs'
test('a private database snapshot restores separately and cannot overwrite a prior copy', (t) => {
  const folder = mkdtempSync(join(tmpdir(), 'aegis-recovery-'))
  t.after(() => rmSync(folder, { recursive: true, force: true }))
  const path = join(folder, 'original.sqlite')
  const backup = join(folder, 'backup.sqlite')
  const restored = join(folder, 'restored.sqlite')
  const origin = 'http://127.0.0.1:4175'
  accounts({ path, origin, env: {} }).close()
  const db = new DatabaseSync(path)
  try {
    for (let i = 0; i < 5; i++) {
      db.prepare('INSERT INTO accounts(id,auth) VALUES (?,?)').run('private-fixture-' + i, 'digest-' + i)
      db.prepare('INSERT INTO patterns VALUES (?,?,?,?)').run(
        'private-fixture-' + i,
        'deposit',
        'email',
        Date.now() + 600000,
      )
    }
    const snapshot = (from, to) =>
      execFileSync('python', ['scripts/account-snapshot.py', '--source', from, to], {
        stdio: 'pipe',
        windowsHide: true,
      })
    snapshot(path, backup)
    assert.throws(() => snapshot(path, backup), /FileExistsError/)
    snapshot(backup, restored)
  } finally {
    db.close()
  }
  const copy = new DatabaseSync(restored)
  try {
    const summary = () =>
      execFileSync(process.execPath, ['scripts/review-patterns.mjs'], {
        env: { ...process.env, AEGIS_DATABASE: restored },
        encoding: 'utf8',
        windowsHide: true,
      })
    const result = summary()
    assert.match(result, /deposit/)
    assert.doesNotMatch(result, /private-fixture/)
    copy.prepare('DELETE FROM accounts WHERE id=?').run('private-fixture-0')
    assert.doesNotMatch(summary(), /deposit/)
  } finally {
    copy.close()
  }
})
