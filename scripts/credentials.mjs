import { createC2pa, Reader, Context } from '@contentauth/c2pa-web'

export async function verify(file, signal) {
  const sdk = await createC2pa({ wasmSrc: '/runtime/c2pa.wasm' })
  const stop = () => sdk.dispose()
  signal.addEventListener('abort', stop, { once: true })
  try {
    signal.throwIfAborted()
    const context = new Context({
      verify: {
        verifyAfterReading: true,
        verifyTrust: false,
        remoteManifestFetch: false,
        ocspFetch: false,
      },
    })
    const reader = await Reader.fromBlob(sdk, file.type, file, context)
    if (!reader) return 'missing'
    try {
      const store = await reader.manifestStore()
      if (!store.active_manifest) return 'unknown'
      switch (store.validation_state) {
        case 'Trusted':
        case 'Valid':
          return 'valid'
        case 'Invalid':
          return 'invalid'
        default:
          return 'unknown'
      }
    } finally {
      await reader.free()
    }
  } finally {
    signal.removeEventListener('abort', stop)
    stop()
  }
}
