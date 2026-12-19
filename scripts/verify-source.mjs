import { readdirSync, readFileSync } from 'node:fs'
const issues = []
const roots = ['src', 'scripts', 'extension', 'mobile', 'tests', 'public']
for (const root of roots)
  for (const relative of readdirSync(root, { recursive: true })) {
    const path = root + '/' + relative.replaceAll('\\', '/')
    if (
      !/\.(ts|tsx|java|swift|js|mjs|ps1|sh|py|yml|html|json|xml)$/.test(path) ||
      path.startsWith('public/runtime/') ||
      path === 'src/feed.json'
    )
      continue
    const data = readFileSync(path, 'utf8')
    if (
      /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|\b(?:sk_(?:live|test)_[a-zA-Z0-9]{16,}|AKIA[A-Z0-9]{16}|ghp_[A-Za-z0-9]{36}|sk-[a-zA-Z0-9_-]{40,})\b/.test(
        data,
      )
    )
      issues.push(path)
  }
if (issues.length) throw Error('Review possible credentials in ' + issues.join(', '))
console.log('No matching credential patterns in first-party source.')
