import { readFileSync, openSync, closeSync, fstatSync } from 'node:fs'
const results = []
for (const file of process.argv.slice(2)) {
  const fd = openSync(file, 'r')
  let item
  try {
    const info = fstatSync(fd)
    if (!info.isFile() || info.size > 2048) throw Error('Select only Aegis practice results.')
    item = JSON.parse(readFileSync(fd, 'utf8'))
  } finally {
    closeSync(fd)
  }
  if (
    item?.exercise !== 'practice-1' ||
    Object.keys(item).length !== 4 ||
    !Array.isArray(item.correct) ||
    item.correct.length !== 5 ||
    !item.correct.every((x) => typeof x === 'boolean') ||
    ![null, 'Helpful', 'Mixed', 'Unhelpful'].includes(item.helpfulness) ||
    ![null, 'Only with independent checks', 'On its own', 'Unsure'].includes(item.trust)
  )
    throw Error('Invalid practice results.')
  results.push(item)
}
if (!results.length) throw Error('Provide the paths to voluntarily shared practice results.')
console.log('Practice files reviewed', results.length)
console.table(
  ['Supplier payment', 'Clean link', 'Voice', 'Support', 'False warning'].map((scenario, index) => ({
    scenario,
    saferChoices: results.filter((r) => r.correct[index]).length,
    total: results.length,
  })),
)
for (const field of ['helpfulness', 'trust']) {
  const counts = new Map()
  for (const item of results) {
    const value = item[field] || 'Skipped'
    counts.set(value, (counts.get(value) || 0) + 1)
  }
  console.log(field, Object.fromEntries(counts))
}
