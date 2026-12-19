import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mono, audioQuality } from '../src/audio.ts'
test('silence, DC offset and a pure tone never reach the generation classifier', () => {
  assert.equal(audioQuality(new Float32Array(16000)), 'quiet')
  assert.equal(audioQuality(new Float32Array(16000).fill(0.8)), 'quiet')
  for (const hz of [220, 440, 1800])
    assert.equal(
      audioQuality(
        Float32Array.from({ length: 32000 }, (_, i) => Math.sin((i * hz * Math.PI) / 8000) * 0.5),
      ),
      'tone',
    )
})
test('stereo analysis includes sound in a second channel and leaves the input untouched', () => {
  const left = new Float32Array(16000)
  const right = Float32Array.from(left, (_, i) => 0.1 * (Math.cos(i * 0.18) + Math.sin(i * 0.42)))
  const data = {
    length: 16000,
    numberOfChannels: 2,
    getChannelData: (i: number) => [left, right][i],
  } as AudioBuffer
  const out = mono(data)
  assert.equal(out[123], right[123] / 2)
  assert.equal(audioQuality(out), 'audible')
  assert.equal(left[123], 0)
})
