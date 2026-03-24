import fs from 'fs'
import path from 'path'

export interface ScannedFile {
  relative_path: string
  abs_path: string
  size: number
  mtime: number
}

const SYSTEM_IGNORE_PATTERNS = [
  '.DS_Store', 'Thumbs.db', 'desktop.ini', '.Spotlight-V100',
  '.Trashes', '.fseventsd', '.TemporaryItems', '.DocumentRevisions-V100',
  '.VolumeIcon.icns', '.localized', '$RECYCLE.BIN', 'System Volume Information', '.Trash',
]

function shouldIgnore(name: string, ignoreSystem: boolean): boolean {
  if (!ignoreSystem) return false
  return SYSTEM_IGNORE_PATTERNS.some((pat) => name === pat || name.startsWith('._'))
}

export type ProgressCallback = (scanned: number, currentFile: string) => void

export async function scanDirectory(
  root: string,
  options: {
    ignoreSystemFiles?: boolean
    signal?: AbortSignal
    onProgress?: ProgressCallback
  } = {}
): Promise<ScannedFile[]> {
  const { ignoreSystemFiles = true, signal, onProgress } = options
  const results: ScannedFile[] = []

  async function walk(dir: string): Promise<void> {
    if (signal?.aborted) return

    let entries: fs.Dirent[]
    try {
      entries = await fs.promises.readdir(dir, { withFileTypes: true })
    } catch {
      return
    }

    for (const entry of entries) {
      if (signal?.aborted) return
      if (shouldIgnore(entry.name, ignoreSystemFiles)) continue

      const abs = path.join(dir, entry.name)

      if (entry.isDirectory()) {
        await walk(abs)
      } else if (entry.isFile()) {
        try {
          const stat = await fs.promises.stat(abs)
          const rel = path.relative(root, abs)
          const relative_path = rel.split(path.sep).join('/')
          results.push({ relative_path, abs_path: abs, size: stat.size, mtime: stat.mtimeMs })
          onProgress?.(results.length, relative_path)
        } catch {
          // skip unreadable files
        }
      }
    }
  }

  await walk(root)
  return results
}
