import { defineConfig } from 'vite'
import { createHash } from 'node:crypto'
const headers = {
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Permissions-Policy': 'geolocation=(), microphone=(), camera=()',
}
export default defineConfig({
  server: { headers, host: '127.0.0.1' },
  preview: { headers, host: '127.0.0.1' },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'react', test: /[\\/]node_modules[\\/](?:react|react-dom|scheduler)[\\/]/ },
            { name: 'page-model', test: /[\\/]src[\\/]pageModel\.json$/ },
            { name: 'url-risk', test: /[\\/]src[\\/](?:lexical\.ts|url(?:Features\.ts|Risk\.ts|Model\.json|Lexical\.json))$/ },
          ],
        },
      },
    },
  },
  plugins: [{
    // The web bundle is entirely client-side. Resolve the two Lucide client
    // boundaries here so they do not turn into directives for a shared chunk.
    name: 'lucide-browser-entry',
    apply: 'build',
    enforce: 'pre',
    transform(code, id) {
      if (!/\/lucide-react\/dist\/esm\/(?:Icon|context)\.mjs$/.test(id)) return
      return code.replace(/^"use client";$/m, '')
    },
  }, {
    name: 'local-reputation-index',
    apply: 'build',
    enforce: 'pre',
    transform(source, id) {
      if (!id.endsWith('/src/feed.json')) return
      const { hashes, ...metadata } = JSON.parse(source)
      const rows = hashes.map((key: string) => Buffer.from(key, 'base64')).sort(Buffer.compare)
      for (const [i, row] of rows.entries()) {
        if (row.length !== 12 || (i && rows[i-1].equals(row))) throw Error('Invalid domain index')
      }
      if (rows.length < 1000 || rows.length > 1000000) throw Error('Invalid domain count')
      const bytes = Buffer.concat(rows)
      const digest = createHash('sha256').update(bytes).digest('hex')
      const fileName = 'assets/domains-' + digest.slice(0,16) + '.bin'
      this.emitFile({type:'asset',fileName,source:bytes})
      return JSON.stringify({...metadata,hashes:[],packed:{path:'/'+fileName,digest,count:rows.length}})
    }
  }],
})
