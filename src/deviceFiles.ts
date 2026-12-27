export const android = typeof location !== 'undefined' && location.origin === 'https://android.aegis.invalid'
let documentPort: MessagePort | undefined

if (android) {
  window.addEventListener('message', (event) => {
    if (event.source !== null || (event.origin !== '' && event.origin !== 'null')) return
    if (event.data !== 'aegis-document' || event.ports.length !== 1 || documentPort) return
    const port = event.ports[0]
    documentPort = port
    port.onmessage = (message) => {
      if (message.data !== 'back') return
      const atRoot = window.dispatchEvent(new Event('aegis-back', { cancelable: true }))
      port.postMessage(atRoot ? 'back-at-root' : 'back-handled')
    }
  })
}

export function saveDocument(name: string, body: string, type = 'application/json') {
  if (android) {
    if (!documentPort || body.length > 2_000_000) {
      window.alert('Unable to save this file. Try again after reopening Aegis.')
      return
    }
    documentPort.postMessage(JSON.stringify({ name, body }))
    return
  }
  const link = document.createElement('a')
  const url = URL.createObjectURL(new Blob([body], { type }))
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}
