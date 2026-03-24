// ── Shared types used across Veritas backend modules ──────────────────────

export type CompareMode = 'quick' | 'smart' | 'deep'
export type SyncMode = 'verify_only' | 'one_way_backup' | 'two_way_sync'

export type ComparisonStatus =
  | 'identical'
  | 'only_left'
  | 'only_right'
  | 'left_newer'
  | 'right_newer'
  | 'different'
  | 'same_content_diff_time'
  | 'conflict'
  | 'needs_verification'

export type SuggestedDecision =
  | 'no_action'
  | 'copy_left_to_right'
  | 'copy_right_to_left'
  | 'manual_review'
  | 'conflict'

export type SessionStatus = 'running' | 'completed' | 'failed' | 'cancelled'
export type SyncActionType =
  | 'copy_left_to_right'
  | 'copy_right_to_left'
  | 'archive'
  | 'skip'
  | 'fail'

// ── Database row shapes ────────────────────────────────────────────────────

export interface FolderPairRow {
  id: string
  name: string
  left_root: string
  right_root: string
  compare_mode: CompareMode
  sync_mode: SyncMode
  ignore_system_files: number
  store_history: number
  archive_replaced: number
  archive_path: string | null
  created_at: number
  updated_at: number
}

export interface ScanSessionRow {
  id: string
  pair_id: string
  started_at: number
  completed_at: number | null
  scan_mode: CompareMode
  total_files: number | null
  identical_count: number
  only_left_count: number
  only_right_count: number
  left_newer_count: number
  right_newer_count: number
  different_count: number
  conflict_count: number
  same_time_diff_content_count: number
  status: SessionStatus
  error_message: string | null
}

export interface FileEntryRow {
  id: string
  session_id: string
  relative_path: string
  side: 'left' | 'right'
  abs_path: string
  size: number | null
  mtime: number | null
  sha256: string | null
}

export interface ComparisonRow {
  id: string
  session_id: string
  relative_path: string
  status: ComparisonStatus
  left_size: number | null
  right_size: number | null
  left_mtime: number | null
  right_mtime: number | null
  left_sha256: string | null
  right_sha256: string | null
  suggested_decision: SuggestedDecision | null
  user_decision: string | null
}

export interface BaselineRow {
  id: string
  pair_id: string
  session_id: string
  created_at: number
  file_count: number
  is_deep_verified: number
  notes: string | null
}

export interface SyncOperationRow {
  id: string
  session_id: string
  started_at: number
  completed_at: number | null
  status: SessionStatus
  total_actions: number
  copied_count: number
  archived_count: number
  skipped_count: number
  failed_count: number
  error_message: string | null
}

export interface SyncActionLogRow {
  id: string
  operation_id: string
  relative_path: string
  action_type: SyncActionType
  src_path: string | null
  dst_path: string | null
  archive_path: string | null
  status: 'pending' | 'done' | 'failed'
  error_message: string | null
  executed_at: number | null
  verified: number
}

// ── IPC payload types (what the frontend receives) ─────────────────────────

export interface FolderPair extends Omit<FolderPairRow, 'ignore_system_files' | 'store_history' | 'archive_replaced'> {
  ignore_system_files: boolean
  store_history: boolean
  archive_replaced: boolean
  lastSession?: ScanSessionRow
}

export interface ScanProgress {
  sessionId: string
  phase: 'scanning' | 'comparing' | 'hashing' | 'saving'
  totalFiles: number
  scannedFiles: number
  hashedFiles: number
  currentFile: string
  elapsedMs: number
  estimatedRemainingMs: number | null
}

export interface SyncProgress {
  operationId: string
  totalActions: number
  completedActions: number
  currentFile: string
  elapsedMs: number
  phase: 'copying' | 'archiving' | 'verifying' | 'done'
}

export interface ComparisonSummary {
  session: ScanSessionRow
  counts: {
    total: number
    identical: number
    only_left: number
    only_right: number
    left_newer: number
    right_newer: number
    different: number
    conflict: number
    same_content_diff_time: number
    needs_verification: number
  }
}

export interface SyncPreviewAction {
  relative_path: string
  action: SuggestedDecision
  left_size: number | null
  right_size: number | null
  left_mtime: number | null
  right_mtime: number | null
  status: ComparisonStatus
  userDecision?: string
}

// ── IPC channel names ───────────────────────────────────────────────────────

export const IPC = {
  PAIRS_LIST: 'pairs:list',
  PAIRS_CREATE: 'pairs:create',
  PAIRS_UPDATE: 'pairs:update',
  PAIRS_DELETE: 'pairs:delete',
  PAIRS_GET: 'pairs:get',

  SCAN_START: 'scan:start',
  SCAN_CANCEL: 'scan:cancel',
  SCAN_PROGRESS: 'scan:progress',

  HASH_FILE: 'hash:file',
  HASH_PAIR: 'hash:pair',
  HASH_PROGRESS: 'hash:progress',

  COMPARE_LIST: 'compare:list',
  COMPARE_GET_SESSION: 'compare:getSession',
  COMPARE_SESSIONS_FOR_PAIR: 'compare:sessionsForPair',

  BASELINE_SET: 'baseline:set',
  BASELINE_GET: 'baseline:get',
  BASELINE_DELETE: 'baseline:delete',

  SYNC_PREVIEW: 'sync:preview',
  SYNC_EXECUTE: 'sync:execute',
  SYNC_CANCEL: 'sync:cancel',
  SYNC_PROGRESS: 'sync:progress',

  HISTORY_SESSIONS: 'history:sessions',
  HISTORY_SESSION_DETAIL: 'history:sessionDetail',

  DIALOG_OPEN_FOLDER: 'dialog:openFolder',
  APP_GET_DATA_PATH: 'app:getDataPath',
} as const
