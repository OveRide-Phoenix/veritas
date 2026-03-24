import { ipcMain, dialog, app, BrowserWindow } from 'electron'
import { v4 as uuidv4 } from 'uuid'
import path from 'path'
import { getDb } from '../db'
import { scanDirectory } from '../scanner'
import { hashFile } from '../hasher'
import { compareFiles } from '../comparer'
import { buildSyncPreview, executeSyncActions } from '../syncer'
import { IPC } from '../types'
import type { FolderPairRow, ScanSessionRow, ComparisonRow, SyncPreviewAction } from '../types'

const activeScanControllers = new Map<string, AbortController>()
const activeSyncControllers = new Map<string, AbortController>()

export function registerIpcHandlers(): void {
  registerPairHandlers()
  registerScanHandlers()
  registerHashHandlers()
  registerCompareHandlers()
  registerBaselineHandlers()
  registerSyncHandlers()
  registerHistoryHandlers()
  registerSystemHandlers()
}

// ── Folder pairs ─────────────────────────────────────────────────────────────

function registerPairHandlers(): void {
  ipcMain.handle(IPC.PAIRS_LIST, () => {
    const db = getDb()
    const pairs = db.prepare('SELECT * FROM folder_pairs ORDER BY created_at DESC').all() as FolderPairRow[]
    return pairs.map((pair) => {
      const lastSession = db.prepare(
        `SELECT * FROM scan_sessions WHERE pair_id = ? AND status = 'completed' ORDER BY completed_at DESC LIMIT 1`
      ).get(pair.id) as ScanSessionRow | undefined
      return {
        ...pair,
        ignore_system_files: Boolean(pair.ignore_system_files),
        store_history: Boolean(pair.store_history),
        archive_replaced: Boolean(pair.archive_replaced),
        lastSession: lastSession ?? null,
      }
    })
  })

  ipcMain.handle(IPC.PAIRS_GET, (_e, id: string) => {
    const db = getDb()
    const pair = db.prepare('SELECT * FROM folder_pairs WHERE id = ?').get(id) as FolderPairRow | undefined
    if (!pair) return null
    return {
      ...pair,
      ignore_system_files: Boolean(pair.ignore_system_files),
      store_history: Boolean(pair.store_history),
      archive_replaced: Boolean(pair.archive_replaced),
    }
  })

  ipcMain.handle(IPC.PAIRS_CREATE, (_e, payload: {
    name: string; left_root: string; right_root: string
    compare_mode: string; sync_mode: string
    ignore_system_files: boolean; store_history: boolean
    archive_replaced: boolean; archive_path?: string
  }) => {
    const db = getDb()
    const id = uuidv4()
    const now = Date.now()
    db.prepare(
      `INSERT INTO folder_pairs (id, name, left_root, right_root, compare_mode, sync_mode, ignore_system_files, store_history, archive_replaced, archive_path, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(id, payload.name, payload.left_root, payload.right_root, payload.compare_mode, payload.sync_mode,
      payload.ignore_system_files ? 1 : 0, payload.store_history ? 1 : 0,
      payload.archive_replaced ? 1 : 0, payload.archive_path ?? null, now, now)
    return db.prepare('SELECT * FROM folder_pairs WHERE id = ?').get(id)
  })

  ipcMain.handle(IPC.PAIRS_UPDATE, (_e, id: string, updates: Partial<FolderPairRow>) => {
    const db = getDb()
    const allowed = ['name', 'left_root', 'right_root', 'compare_mode', 'sync_mode',
      'ignore_system_files', 'store_history', 'archive_replaced', 'archive_path']
    const fields = Object.keys(updates).filter((k) => allowed.includes(k))
    if (fields.length === 0) return null
    const setClauses = fields.map((f) => `${f} = ?`).join(', ')
    const values = fields.map((f) => {
      const v = (updates as Record<string, unknown>)[f]
      return typeof v === 'boolean' ? (v ? 1 : 0) : v
    })
    db.prepare(`UPDATE folder_pairs SET ${setClauses}, updated_at = ? WHERE id = ?`).run(...values, Date.now(), id)
    return db.prepare('SELECT * FROM folder_pairs WHERE id = ?').get(id)
  })

  ipcMain.handle(IPC.PAIRS_DELETE, (_e, id: string) => {
    getDb().prepare('DELETE FROM folder_pairs WHERE id = ?').run(id)
    return { ok: true }
  })
}

// ── Scanning ──────────────────────────────────────────────────────────────────

function registerScanHandlers(): void {
  ipcMain.handle(IPC.SCAN_START, async (event, payload: { pairId: string; mode?: 'quick' | 'smart' | 'deep' }) => {
    const db = getDb()
    const pair = db.prepare('SELECT * FROM folder_pairs WHERE id = ?').get(payload.pairId) as FolderPairRow | undefined
    if (!pair) throw new Error(`Folder pair not found: ${payload.pairId}`)

    const mode = payload.mode ?? pair.compare_mode
    const sessionId = uuidv4()
    const startedAt = Date.now()
    db.prepare(`INSERT INTO scan_sessions (id, pair_id, started_at, scan_mode, status) VALUES (?, ?, ?, ?, 'running')`)
      .run(sessionId, pair.id, startedAt, mode)

    const controller = new AbortController()
    activeScanControllers.set(sessionId, controller)
    const win = BrowserWindow.fromWebContents(event.sender)

    const sendProgress = (phase: string, totalFiles: number, scannedFiles: number, hashedFiles: number, currentFile: string): void => {
      win?.webContents.send(IPC.SCAN_PROGRESS, {
        sessionId, phase, totalFiles, scannedFiles, hashedFiles, currentFile,
        elapsedMs: Date.now() - startedAt, estimatedRemainingMs: null,
      })
    }

    ;(async () => {
      try {
        let scannedCount = 0
        const [leftFiles, rightFiles] = await Promise.all([
          scanDirectory(pair.left_root, {
            ignoreSystemFiles: Boolean(pair.ignore_system_files),
            signal: controller.signal,
            onProgress: (n, f) => { scannedCount = n; sendProgress('scanning', 0, n, 0, f) },
          }),
          scanDirectory(pair.right_root, {
            ignoreSystemFiles: Boolean(pair.ignore_system_files),
            signal: controller.signal,
          }),
        ])

        if (controller.signal.aborted) {
          db.prepare(`UPDATE scan_sessions SET status = 'cancelled', completed_at = ? WHERE id = ?`).run(Date.now(), sessionId)
          return
        }

        sendProgress('comparing', leftFiles.length + rightFiles.length, scannedCount, 0, '')

        let hashCount = 0
        const comparisons = await compareFiles({
          sessionId, leftFiles, rightFiles, mode, signal: controller.signal,
          onProgress: (hashed, _total, currentFile) => {
            hashCount = hashed
            sendProgress('hashing', leftFiles.length + rightFiles.length, scannedCount, hashed, currentFile)
          },
        })

        if (controller.signal.aborted) {
          db.prepare(`UPDATE scan_sessions SET status = 'cancelled', completed_at = ? WHERE id = ?`).run(Date.now(), sessionId)
          return
        }

        sendProgress('saving', comparisons.length, scannedCount, hashCount, '')

        const insertEntry = db.prepare(
          `INSERT INTO file_entries (id, session_id, relative_path, side, abs_path, size, mtime, sha256) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        )
        const insertComparison = db.prepare(
          `INSERT INTO comparisons (id, session_id, relative_path, status, left_size, right_size, left_mtime, right_mtime, left_sha256, right_sha256, suggested_decision, user_decision) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        const counts = { identical: 0, only_left: 0, only_right: 0, left_newer: 0, right_newer: 0, different: 0, conflict: 0, same_content_diff_time: 0 }

        db.transaction(() => {
          for (const f of leftFiles) insertEntry.run(uuidv4(), sessionId, f.relative_path, 'left', f.abs_path, f.size, f.mtime, null)
          for (const f of rightFiles) insertEntry.run(uuidv4(), sessionId, f.relative_path, 'right', f.abs_path, f.size, f.mtime, null)
          for (const c of comparisons) {
            insertComparison.run(c.id, c.session_id, c.relative_path, c.status, c.left_size, c.right_size, c.left_mtime, c.right_mtime, c.left_sha256, c.right_sha256, c.suggested_decision, c.user_decision)
            if (c.status in counts) counts[c.status as keyof typeof counts]++
          }
          db.prepare(
            `UPDATE scan_sessions SET status = 'completed', completed_at = ?, total_files = ?,
             identical_count = ?, only_left_count = ?, only_right_count = ?,
             left_newer_count = ?, right_newer_count = ?, different_count = ?,
             conflict_count = ?, same_time_diff_content_count = ? WHERE id = ?`
          ).run(Date.now(), comparisons.length, counts.identical, counts.only_left, counts.only_right,
            counts.left_newer, counts.right_newer, counts.different, counts.conflict,
            counts.same_content_diff_time, sessionId)
        })()

        win?.webContents.send(IPC.SCAN_PROGRESS, {
          sessionId, phase: 'done', totalFiles: comparisons.length, scannedFiles: scannedCount,
          hashedFiles: hashCount, currentFile: '', elapsedMs: Date.now() - startedAt, estimatedRemainingMs: 0,
        })
      } catch (err) {
        db.prepare(`UPDATE scan_sessions SET status = 'failed', error_message = ?, completed_at = ? WHERE id = ?`)
          .run(String(err), Date.now(), sessionId)
        win?.webContents.send(IPC.SCAN_PROGRESS, { sessionId, phase: 'error', error: String(err) })
      } finally {
        activeScanControllers.delete(sessionId)
      }
    })()

    return { sessionId }
  })

  ipcMain.handle(IPC.SCAN_CANCEL, (_e, sessionId: string) => {
    const controller = activeScanControllers.get(sessionId)
    if (controller) { controller.abort(); activeScanControllers.delete(sessionId) }
    return { ok: true }
  })
}

// ── Hashing ───────────────────────────────────────────────────────────────────

function registerHashHandlers(): void {
  ipcMain.handle(IPC.HASH_FILE, async (_e, absPath: string) => {
    return { path: absPath, sha256: await hashFile(absPath) }
  })

  ipcMain.handle(IPC.HASH_PAIR, async (event, payload: { sessionId: string; relativePaths?: string[] }) => {
    const db = getDb()
    const operationId = uuidv4()
    const win = BrowserWindow.fromWebContents(event.sender)
    const session = db.prepare('SELECT * FROM scan_sessions WHERE id = ?').get(payload.sessionId) as ScanSessionRow | undefined
    if (!session) throw new Error('Session not found')

    const whereClause = payload.relativePaths?.length
      ? `AND relative_path IN (${payload.relativePaths.map(() => '?').join(',')})`
      : ''
    const comparisons = db.prepare(
      `SELECT * FROM comparisons WHERE session_id = ? AND status IN ('needs_verification', 'left_newer', 'right_newer', 'different') ${whereClause}`
    ).all(payload.sessionId, ...(payload.relativePaths ?? [])) as ComparisonRow[]

    let hashed = 0
    const total = comparisons.length * 2
    const updateHash = db.prepare(`UPDATE comparisons SET left_sha256 = ?, right_sha256 = ?, status = ? WHERE id = ?`)
    const updateEntry = db.prepare(`UPDATE file_entries SET sha256 = ? WHERE session_id = ? AND relative_path = ? AND side = ?`)
    const controller = new AbortController()

    ;(async () => {
      for (const c of comparisons) {
        if (controller.signal.aborted) break
        const pair = db.prepare('SELECT * FROM folder_pairs WHERE id = ?').get(session.pair_id) as FolderPairRow
        const leftEntry = db.prepare(`SELECT abs_path FROM file_entries WHERE session_id = ? AND relative_path = ? AND side = 'left'`).get(payload.sessionId, c.relative_path) as { abs_path: string } | undefined
        const rightEntry = db.prepare(`SELECT abs_path FROM file_entries WHERE session_id = ? AND relative_path = ? AND side = 'right'`).get(payload.sessionId, c.relative_path) as { abs_path: string } | undefined
        const leftPath = leftEntry?.abs_path ?? path.join(pair.left_root, ...c.relative_path.split('/'))
        const rightPath = rightEntry?.abs_path ?? path.join(pair.right_root, ...c.relative_path.split('/'))

        const [lHash, rHash] = await Promise.all([hashFile(leftPath, controller.signal), hashFile(rightPath, controller.signal)])
        hashed += 2

        let newStatus: string = c.status
        if (lHash && rHash) {
          newStatus = lHash === rHash
            ? (Math.abs((c.left_mtime ?? 0) - (c.right_mtime ?? 0)) <= 2000 ? 'identical' : 'same_content_diff_time')
            : ((c.left_mtime ?? 0) > (c.right_mtime ?? 0) ? 'left_newer' : 'right_newer')
        }
        updateHash.run(lHash, rHash, newStatus, c.id)
        if (lHash) updateEntry.run(lHash, payload.sessionId, c.relative_path, 'left')
        if (rHash) updateEntry.run(rHash, payload.sessionId, c.relative_path, 'right')
        win?.webContents.send(IPC.HASH_PROGRESS, { operationId, hashed, total, currentFile: c.relative_path })
      }
      win?.webContents.send(IPC.HASH_PROGRESS, { operationId, hashed, total, currentFile: '', done: true })
    })()

    return { operationId, total }
  })
}

// ── Compare ───────────────────────────────────────────────────────────────────

function registerCompareHandlers(): void {
  ipcMain.handle(IPC.COMPARE_LIST, (_e, payload: { sessionId: string; status?: string; search?: string; limit?: number; offset?: number }) => {
    const db = getDb()
    const conditions: string[] = ['session_id = ?']
    const params: unknown[] = [payload.sessionId]
    if (payload.status && payload.status !== 'all') { conditions.push('status = ?'); params.push(payload.status) }
    if (payload.search) { conditions.push('relative_path LIKE ?'); params.push(`%${payload.search}%`) }
    const where = conditions.join(' AND ')
    const limit = payload.limit ?? 500
    const offset = payload.offset ?? 0
    const rows = db.prepare(`SELECT * FROM comparisons WHERE ${where} ORDER BY relative_path LIMIT ? OFFSET ?`).all(...params, limit, offset)
    const total = (db.prepare(`SELECT COUNT(*) as n FROM comparisons WHERE ${where}`).get(...params) as { n: number }).n
    return { rows, total }
  })

  ipcMain.handle(IPC.COMPARE_GET_SESSION, (_e, sessionId: string) => {
    const db = getDb()
    const session = db.prepare('SELECT * FROM scan_sessions WHERE id = ?').get(sessionId)
    if (!session) return null
    const counts = db.prepare(`SELECT status, COUNT(*) as count FROM comparisons WHERE session_id = ? GROUP BY status`).all(sessionId) as { status: string; count: number }[]
    return { session, counts }
  })

  ipcMain.handle(IPC.COMPARE_SESSIONS_FOR_PAIR, (_e, pairId: string, limit = 20) => {
    return getDb().prepare(`SELECT * FROM scan_sessions WHERE pair_id = ? ORDER BY started_at DESC LIMIT ?`).all(pairId, limit)
  })
}

// ── Baselines ─────────────────────────────────────────────────────────────────

function registerBaselineHandlers(): void {
  ipcMain.handle(IPC.BASELINE_SET, (_e, payload: { pairId: string; sessionId: string; notes?: string }) => {
    const db = getDb()
    const session = db.prepare(
      `SELECT * FROM scan_sessions WHERE id = ? AND pair_id = ? AND status = 'completed'`
    ).get(payload.sessionId, payload.pairId) as ScanSessionRow | undefined
    if (!session) throw new Error('Cannot set baseline from incomplete or missing session')

    const fileCount = (db.prepare(`SELECT COUNT(*) as n FROM comparisons WHERE session_id = ?`).get(payload.sessionId) as { n: number }).n
    const isDeepVerified = (db.prepare(`SELECT COUNT(*) as n FROM comparisons WHERE session_id = ? AND left_sha256 IS NOT NULL`).get(payload.sessionId) as { n: number }).n > 0
    const id = uuidv4()
    db.prepare(
      `INSERT OR REPLACE INTO baselines (id, pair_id, session_id, created_at, file_count, is_deep_verified, notes) VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(id, payload.pairId, payload.sessionId, Date.now(), fileCount, isDeepVerified ? 1 : 0, payload.notes ?? null)
    return db.prepare('SELECT * FROM baselines WHERE id = ?').get(id)
  })

  ipcMain.handle(IPC.BASELINE_GET, (_e, pairId: string) => {
    return getDb().prepare(`SELECT * FROM baselines WHERE pair_id = ? ORDER BY created_at DESC LIMIT 1`).get(pairId)
  })

  ipcMain.handle(IPC.BASELINE_DELETE, (_e, pairId: string) => {
    getDb().prepare('DELETE FROM baselines WHERE pair_id = ?').run(pairId)
    return { ok: true }
  })
}

// ── Sync ──────────────────────────────────────────────────────────────────────

function registerSyncHandlers(): void {
  ipcMain.handle(IPC.SYNC_PREVIEW, (_e, payload: { sessionId: string }) => {
    const db = getDb()
    const session = db.prepare('SELECT * FROM scan_sessions WHERE id = ?').get(payload.sessionId) as ScanSessionRow | undefined
    if (!session) throw new Error('Session not found')
    const pair = db.prepare('SELECT * FROM folder_pairs WHERE id = ?').get(session.pair_id) as FolderPairRow
    const comparisons = db.prepare('SELECT * FROM comparisons WHERE session_id = ?').all(payload.sessionId) as ComparisonRow[]
    if (pair.sync_mode === 'verify_only') return { actions: [], message: 'Pair is set to verify-only. No sync actions available.' }
    const actions = buildSyncPreview(comparisons, {
      leftRoot: pair.left_root,
      rightRoot: pair.right_root,
      syncMode: pair.sync_mode as 'one_way_backup' | 'two_way_sync',
    })
    return { actions }
  })

  ipcMain.handle(IPC.SYNC_EXECUTE, async (event, payload: { sessionId: string; actions: SyncPreviewAction[]; verifyAfterCopy?: boolean }) => {
    const db = getDb()
    const session = db.prepare('SELECT * FROM scan_sessions WHERE id = ?').get(payload.sessionId) as ScanSessionRow | undefined
    if (!session) throw new Error('Session not found')
    const pair = db.prepare('SELECT * FROM folder_pairs WHERE id = ?').get(session.pair_id) as FolderPairRow
    const operationId = uuidv4()
    const controller = new AbortController()
    activeSyncControllers.set(operationId, controller)
    db.prepare(`INSERT INTO sync_operations (id, session_id, started_at, status, total_actions) VALUES (?, ?, ?, 'running', ?)`)
      .run(operationId, payload.sessionId, Date.now(), payload.actions.length)
    const win = BrowserWindow.fromWebContents(event.sender)
    const startedAt = Date.now()

    ;(async () => {
      try {
        const results = await executeSyncActions(payload.actions, {
          leftRoot: pair.left_root,
          rightRoot: pair.right_root,
          archiveEnabled: Boolean(pair.archive_replaced),
          archivePath: pair.archive_path,
          verifyAfterCopy: payload.verifyAfterCopy ?? true,
          signal: controller.signal,
          onProgress: (completed, total, currentFile, phase) => {
            win?.webContents.send(IPC.SYNC_PROGRESS, { operationId, totalActions: total, completedActions: completed, currentFile, phase, elapsedMs: Date.now() - startedAt })
          },
        })

        const copied = results.filter((r) => r.action_type !== 'skip' && r.status === 'done').length
        const archived = results.filter((r) => r.archive_path).length
        const skipped = results.filter((r) => r.action_type === 'skip').length
        const failed = results.filter((r) => r.status === 'failed').length

        const insertLog = db.prepare(
          `INSERT INTO sync_action_log (id, operation_id, relative_path, action_type, src_path, dst_path, archive_path, status, error_message, executed_at, verified) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        db.transaction(() => {
          for (const r of results) {
            insertLog.run(r.id, operationId, r.relative_path, r.action_type, r.src_path, r.dst_path, r.archive_path, r.status, r.error_message, r.executed_at, r.verified ? 1 : 0)
          }
          db.prepare(
            `UPDATE sync_operations SET status = 'completed', completed_at = ?, copied_count = ?, archived_count = ?, skipped_count = ?, failed_count = ? WHERE id = ?`
          ).run(Date.now(), copied, archived, skipped, failed, operationId)
        })()

        win?.webContents.send(IPC.SYNC_PROGRESS, {
          operationId, totalActions: payload.actions.length, completedActions: results.length,
          currentFile: '', phase: 'done', results: { copied, archived, skipped, failed },
        })
      } catch (err) {
        db.prepare(`UPDATE sync_operations SET status = 'failed', error_message = ?, completed_at = ? WHERE id = ?`)
          .run(String(err), Date.now(), operationId)
      } finally {
        activeSyncControllers.delete(operationId)
      }
    })()

    return { operationId }
  })

  ipcMain.handle(IPC.SYNC_CANCEL, (_e, operationId: string) => {
    const controller = activeSyncControllers.get(operationId)
    if (controller) { controller.abort(); activeSyncControllers.delete(operationId) }
    return { ok: true }
  })
}

// ── History ───────────────────────────────────────────────────────────────────

function registerHistoryHandlers(): void {
  ipcMain.handle(IPC.HISTORY_SESSIONS, (_e, payload: { pairId?: string; limit?: number; offset?: number }) => {
    const db = getDb()
    const conditions: string[] = []
    const params: unknown[] = []
    if (payload.pairId) { conditions.push('pair_id = ?'); params.push(payload.pairId) }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''
    const limit = payload.limit ?? 50
    const offset = payload.offset ?? 0
    const rows = db.prepare(`SELECT * FROM scan_sessions ${where} ORDER BY started_at DESC LIMIT ? OFFSET ?`).all(...params, limit, offset)
    const total = (db.prepare(`SELECT COUNT(*) as n FROM scan_sessions ${where}`).get(...params) as { n: number }).n
    return { rows, total }
  })

  ipcMain.handle(IPC.HISTORY_SESSION_DETAIL, (_e, sessionId: string) => {
    const db = getDb()
    const session = db.prepare('SELECT * FROM scan_sessions WHERE id = ?').get(sessionId)
    if (!session) return null
    const syncOps = db.prepare('SELECT * FROM sync_operations WHERE session_id = ? ORDER BY started_at DESC').all(sessionId)
    return { session, syncOps }
  })
}

// ── System ────────────────────────────────────────────────────────────────────

function registerSystemHandlers(): void {
  ipcMain.handle(IPC.DIALOG_OPEN_FOLDER, async (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    const result = await dialog.showOpenDialog(win!, { properties: ['openDirectory'] })
    if (result.canceled || result.filePaths.length === 0) return null
    return result.filePaths[0]
  })

  ipcMain.handle(IPC.APP_GET_DATA_PATH, () => {
    return path.join(app.getPath('userData'), 'veritas-data')
  })
}
