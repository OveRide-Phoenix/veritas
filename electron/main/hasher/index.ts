import crypto from 'crypto'
import fs from 'fs'

const HASH_ALGO = 'sha256'
const CHUNK_SIZE = 64 * 1024

export async function hashFile(absPath: string, signal?: AbortSignal): Promise<string | null> {
  return new Promise((resolve) => {
    try {
      const hash = crypto.createHash(HASH_ALGO)
      const stream = fs.createReadStream(absPath, { highWaterMark: CHUNK_SIZE })

      stream.on('data', (chunk) => {
        if (signal?.aborted) { stream.destroy(); resolve(null); return }
        hash.update(chunk)
      })
      stream.on('end', () => resolve(hash.digest('hex')))
      stream.on('error', () => resolve(null))
    } catch {
      resolve(null)
    }
  })
}

export async function filesAreIdentical(pathA: string, pathB: string, signal?: AbortSignal): Promise<boolean> {
  const [hashA, hashB] = await Promise.all([hashFile(pathA, signal), hashFile(pathB, signal)])
  if (hashA === null || hashB === null) return false
  return hashA === hashB
}
