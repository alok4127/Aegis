import { DatabaseSync } from 'node:sqlite'
import { homedir } from 'node:os'
import { join } from 'node:path'
const path =
  process.env.AEGIS_DATABASE || join(homedir(), 'AppData', 'Local', 'Aegis', 'accounts.sqlite')
const db = new DatabaseSync(path, { readOnly: true })
try {
  const rows = db
    .prepare(
      'SELECT category,channel,count(*) AS reports FROM patterns WHERE expires>? GROUP BY category,channel HAVING count(*)>=5 ORDER BY reports DESC',
    )
    .all(Date.now())
  if (rows.length) console.table(rows)
  else console.log('No active patterns reported by at least five accounts.')
} finally {
  db.close()
}
