// Average channels before analysis so a voice on the right channel isn't missed.
export function mono(buffer: AudioBuffer) {
  if (buffer.numberOfChannels === 1) return buffer.getChannelData(0).slice()
  const mix = new Float32Array(buffer.length)
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const data = buffer.getChannelData(c)
    for (let i = 0; i < mix.length; i++) mix[i] += data[i] / buffer.numberOfChannels
  }
  return mix
}

export function audioQuality(samples: Float32Array) {
  // A stationary sinusoid obeys x[n-1]+x[n+1] = a*x[n]. Reject near-exact tones
  // before a speech-only classifier can assign them a misleading generation score.
  let energy = 0,
    sum = 0,
    product = 0
  for (let i = 1; i < samples.length - 1; i++) {
    const x = samples[i]
    sum += x
    energy += x * x
    product += x * (samples[i - 1] + samples[i + 1])
  }
  const n = samples.length - 2
  if (n < 1 || energy / n - (sum / n) ** 2 < 0.003 ** 2) return 'quiet'
  const coefficient = product / energy
  let err = 0
  for (let i = 1; i < samples.length - 1; i++) {
    err += (samples[i - 1] + samples[i + 1] - coefficient * samples[i]) ** 2
    if (err > energy * 1e-6) return 'audible'
  }
  return 'tone'
}
