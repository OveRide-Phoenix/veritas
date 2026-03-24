import fs from 'fs'
import path from 'path'
import { v4 as uuidv4 } from 'uuid'
import { hashFile } from '../hasher'
import type { ComparisonRow, SyncActionType, SyncPreviewAction } from '../types'

export interface SyncOptions {
  leftRoot: string
  rightRoot: string
  archiveEnabled: boolean
  archivePath: string | null
  verifyAfterCopy: boolean
  signal?: AbortSignal
  onProgress?: (completedActions: number, totalActions: number, currentFile: string, phase: 'copying' | 'archiving' | 'verifying') => void
}

export interface SyncActionResult {
  id: string
  relative_path: string
  action_type: SyncActionType
  src_path: string | null
  dst_path: string | null
  archive_path: string | null
  status: 'done' | 'failed'
  error_message: string | null
  executed_at: number
  verified: boolean
}

export function buildSyncPreview(
  comparisons: ComparisonRow[],
  options: { leftRoot: string; rightRoot: string; syncMode: 'one_way_backup' | 'two_way_sync' }
): SyncPreviewAction[] {
  const actions: SyncPreviewAction[] = []

  for (const c of comparisons) {
    const decision = (c.user_decision ?? c.suggested_decision) as string
    let action: SyncPreviewAction['action'] | null = null

    switch (c.status) {
      case 'only_left':
        if (options.syncMode === 'one_way_backup' || options.syncMode === 'two_way_sync')
          action = 'copy_left_to_right'
        break
      case 'only_right':
        if (options.syncMode === 'two_way_sync') action = 'copy_right_to_left'
        break
      case 'left_newer': action = 'copy_left_to_right'; break
      case 'right_newer':
        action = options.syncMode === 'two_way_sync' ? 'copy_right_to_left' : 'no_action'
        break
      case 'identical': case 'same_content_diff_time': action = 'no_action'; break
      case 'conflict': case 'different': case 'needs_verification':
        action = (decision as SyncPreviewAction['action']) ?? 'manual_review'
        break
    }

    if (action && action !== 'no_action') {
      actions.push({
        relative_path: c.relative_path,
        action,
        left_size: c.left_size,
        right_size: c.right_size,
        left_mtime: c.left_mtime,
        right_mtime: c.right_mtime,
        status: c.status,
        userDecision: c.user_decision ?? undefined,
      })
    }
  }

  return actions
}

export async function executeSyncActions(
  actions: SyncPreviewAction[],
  options: SyncOptions
): Promise<SyncActionResult[]> {
  const { signal, onProgress } = options
  const results: SyncActionResult[] = []
  let completed = 0

  for (const action of actions) {
    if (signal?.aborted) break

    if (action.action === 'manual_review' || action.action === 'no_action' || action.action === 'conflict') {
      results.push({
        id: uuidv4(), relative_path: action.relative_path, action_type: 'skip',
        src_path: null, dst_path: null, archive_path: null,
        status: 'done', error_message: null, executed_at: Date.now(), verified: false,
      })
      completed++
      onProgress?.(completed, actions.length, action.relative_path, 'copying')
      continue
    }

    const result = await executeSingleAction(action, {
      ...options,
      onProgress: (phase) => onProgress?.(completed, actions.length, action.relative_path, phase),
    })
    results.push(result)
    completed++
  }

  return results
}

async function executeSingleAction(
  action: SyncPreviewAction,
  options: Omit<SyncOptions, 'onProgress'> & { onProgress: (phase: 'copying' | 'archiving' | 'verifying') => void }
): Promise<SyncActionResult> {
  const { leftRoot, rightRoot, archiveEnabled, archivePath, verifyAfterCopy, signal, onProgress } = options
  const id = uuidv4()
  const now = Date.now()

  const src = action.action === 'copy_left_to_right'
    ? path.join(leftRoot, ...action.relative_path.split('/'))
    : path.join(rightRoot, ...action.relative_path.split('/'))
  const dst = action.action === 'copy_left_to_right'
    ? path.join(rightRoot, ...action.relative_path.split('/'))
    : path.join(leftRoot, ...action.relative_path.split('/'))

  let archivedTo: string | null = null

  try {
    if (archiveEnabled && fs.existsSync(dst)) {
      onProgress('archiving')
      archivedTo = await archiveFile(dst, archivePath, action.relative_path)
    }

    await fs.promises.mkdir(path.dirname(dst), { recursive: true })
    onProgress('copying')
    if (signal?.aborted) return skippedResult(id, action.relative_path, action.action as SyncActionType, src, dst, archivedTo, now)
    await fs.promises.copyFile(src, dst)

    let verified = false
    if (verifyAfterCopy) {
      onProgress('verifying')
      verified = await filesAreIdenticalHashes(src, dst, signal)
      if (!verified) {
        return {
          id, relative_path: action.relative_path, action_type: action.action as SyncActionType,
          src_path: src, dst_path: dst, archive_path: archivedTo,
          status: 'failed', error_message: 'Post-copy verification failed: hashes do not match',
          executed_at: now, verified: false,
        }
      }
    }

    return {
      id, relative_path: action.relative_path, action_type: action.action as SyncActionType,
      src_path: src, dst_path: dst, archive_path: archivedTo,
      status: 'done', error_message: null, executed_at: now, verified,
    }
  } catch (err) {
    return {
      id, relative_path: action.relative_path, action_type: action.action as SyncActionType,
      src_path: src, dst_path: dst, archive_path: archivedTo,
      status: 'failed', error_message: String(err), executed_at: now, verified: false,
    }
  }
}

async function archiveFile(filePath: string, archiveRoot: string | null, relPath: string): Promise<string> {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
  const baseDir = archiveRoot ?? path.join(path.dirname(filePath), '.veritas-archive')
  const archiveDest = path.join(baseDir, timestamp, ...relPath.split('/'))
  await fs.promises.mkdir(path.dirname(archiveDest), { recursive: true })
  await fs.promises.copyFile(filePath, archiveDest)
  return archiveDest
}

async function filesAreIdenticalHashes(pathA: string, pathB: string, signal?: AbortSignal): Promise<boolean> {
  const [a, b] = await Promise.all([hashFile(pathA, signal), hashFile(pathB, signal)])
  return a !== null && b !== null && a === b
}

function skippedResult(
  id: string, relPath: string, actionType: SyncActionType,
  src: string, dst: string, archivePath: string | null, now: number
): SyncActionResult {
  return {
    id, relative_path: relPath, action_type: 'skip',
    src_path: src, dst_path: dst, archive_path: archivePath,
    status: 'done', error_message: null, executed_at: now, verified: false,
  }
}
