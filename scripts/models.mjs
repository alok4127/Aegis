import { createHash } from 'node:crypto'
import { installVerified } from './verified-file.mjs'
import { mkdir, readFile } from 'node:fs/promises'
export const models = {
  transcript: [
    'Xenova/wav2vec2-base-960h/resolve/a19f851b3d42865797e410752b4c570c871e4825/onnx/model_quantized.onnx',
    'cd5040c147381580ed73258143dd8e0c28e800a09e74ee42ee2b3e8cb4d760a3',
  ],
  image: [
    'Red-had1911/deepfake-detector-onnx/resolve/ae9cd3258b714a4afa4766c8c4de30bbde53dc0d/generative_detector.onnx',
    'd7bb021fc2622d1f746da29010ef02d07028a76ab8c7759b0406c1d6763d1e72',
  ],
  voice: [
    'nakas/gpttrace-wavlm-audio-v3/resolve/c4c32cbedfc8d7f037181f4ba3d387bc6be8d96f/onnx/model_quantized.onnx',
    '81ecdf5bb8b9f7755718a26e16d2d1dbc0087339daaa14666ff3a1f03a513e73',
  ],
  text: [
    'onnx-community/phishing-email-detection-distilbert_v2.4.1-ONNX/resolve/8b488fdbc432690dd9323f5fd8119c5f3290b46b/onnx/model_quantized.onnx',
    'ef6330f3f756e45e17a67bc7d7bc0c41996bee52b28ba7b1b537342866436530',
  ],
}
await mkdir('public/models', { recursive: true })
async function get(name, path, hash) {
  if (!/^(?:(?:transcript|image|voice|text)\.onnx|vocab\.txt)$/.test(name)) throw Error('Unknown model')
  const file = 'public/models/' + name
  const digest = (b) => createHash('sha256').update(b).digest('hex')
  if (
    hash &&
    (await readFile(file).then(
      (b) => digest(b) === hash,
      () => false,
    ))
  )
    return
  const res = await fetch('https://huggingface.co/' + path, { signal: AbortSignal.timeout(240000) })
  if (!res.ok) throw Error(name + ' HTTP ' + res.status)
  const b = Buffer.from(await res.arrayBuffer())
  await installVerified(file, b, hash)
  console.log(name, b.length, hash)
}
const results = await Promise.allSettled([
  ...Object.entries(models).map(([name, [path, hash]]) => get(name + '.onnx', path, hash)),
  get(
    'vocab.txt',
    models.text[0].replace('onnx/model_quantized.onnx', 'vocab.txt'),
    '07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3',
  ),
])
for (const r of results)
  if (r.status === 'rejected') {
    console.error(r.reason.message)
    process.exitCode = 1
  }
