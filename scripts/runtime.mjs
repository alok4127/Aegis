import { mkdirSync, copyFileSync } from 'node:fs'
import { build } from 'esbuild'
mkdirSync('public/runtime', { recursive: true })
const sdk = 'node_modules/@contentauth/c2pa-web/dist/'
copyFileSync(sdk + 'resources/c2pa_bg.wasm', 'public/runtime/c2pa.wasm')
await build({
  entryPoints: ['scripts/credentials.mjs'],
  outfile: 'public/runtime/credentials.mjs',
  bundle: true,
  format: 'esm',
  minify: true,
})
for (const path of [
  'onnxruntime-web/dist/ort.wasm.bundle.min.mjs',
  'onnxruntime-web/dist/ort-wasm-simd-threaded.mjs',
  'onnxruntime-web/dist/ort-wasm-simd-threaded.wasm',
  'tesseract.js/dist/worker.min.js',
  'tesseract.js-core/tesseract-core-lstm.wasm.js',
  '@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz',
]) {
  copyFileSync('node_modules/' + path, 'public/runtime/' + path.split('/').at(-1))
}
