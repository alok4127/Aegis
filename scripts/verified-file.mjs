import { createHash, randomUUID } from 'node:crypto'
import { open, rename, unlink } from 'node:fs/promises'

// Publish complete, pinned artifacts only. Never follow an existing destination symlink.
export function verifyBytes(bytes, expected) {
  if (!/^[a-f0-9]{64}$/.test(expected) || createHash('sha256').update(bytes).digest('hex') !== expected)
    throw Error('Artifact SHA-256 mismatch')
}
export async function installVerified(file, bytes, expected) {
  verifyBytes(bytes, expected)
  const tmp = file + '.' + randomUUID() + '.part'
  const fd = await open(tmp, 'wx', 0o644)
  try {
    try {
      await fd.writeFile(bytes)
      await fd.sync()
    } finally {
      await fd.close()
    }
    await rename(tmp, file)
  } catch (error) {
    await unlink(tmp).catch(() => {})
    throw error
  }
}
