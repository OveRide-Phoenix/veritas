export const SCHEMA_VERSION = 1

export const CREATE_TABLES_SQL = `
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS schema_version (
    version INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS folder_pairs (
    id           TEXT PRIMARY KEY,
    name         TEXT NOT NULL,
    left_root    TEXT NOT NULL,
    right_root   TEXT NOT NULL,
    compare_mode TEXT NOT NULL DEFAULT 'smart',
    sync_mode    TEXT NOT NULL DEFAULT 'verify_only',
    ignore_system_files INTEGER NOT NULL DEFAULT 1,
    store_history       INTEGER NOT NULL DEFAULT 1,
    archive_replaced    INTEGER NOT NULL DEFAULT 1,
    archive_path        TEXT,
    created_at   INTEGER NOT NULL,
    updated_at   INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS scan_sessions (
    id              TEXT PRIMARY KEY,
    pair_id         TEXT NOT NULL,
    started_at      INTEGER NOT NULL,
    completed_at    INTEGER,
    scan_mode       TEXT NOT NULL,
    total_files     INTEGER,
    identical_count    INTEGER DEFAULT 0,
    only_left_count    INTEGER DEFAULT 0,
    only_right_count   INTEGER DEFAULT 0,
    left_newer_count   INTEGER DEFAULT 0,
    right_newer_count  INTEGER DEFAULT 0,
    different_count    INTEGER DEFAULT 0,
    conflict_count     INTEGER DEFAULT 0,
    same_time_diff_content_count INTEGER DEFAULT 0,
    status          TEXT NOT NULL DEFAULT 'running',
    error_message   TEXT,
    FOREIGN KEY (pair_id) REFERENCES folder_pairs(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS file_entries (
    id            TEXT PRIMARY KEY,
    session_id    TEXT NOT NULL,
    relative_path TEXT NOT NULL,
    side          TEXT NOT NULL,
    abs_path      TEXT NOT NULL,
    size          INTEGER,
    mtime         INTEGER,
    sha256        TEXT,
    FOREIGN KEY (session_id) REFERENCES scan_sessions(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_file_entries_session
    ON file_entries (session_id, side, relative_path);

  CREATE TABLE IF NOT EXISTS comparisons (
    id            TEXT PRIMARY KEY,
    session_id    TEXT NOT NULL,
    relative_path TEXT NOT NULL,
    status        TEXT NOT NULL,
    left_size     INTEGER,
    right_size    INTEGER,
    left_mtime    INTEGER,
    right_mtime   INTEGER,
    left_sha256   TEXT,
    right_sha256  TEXT,
    suggested_decision TEXT,
    user_decision TEXT,
    FOREIGN KEY (session_id) REFERENCES scan_sessions(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_comparisons_session
    ON comparisons (session_id, status);

  CREATE TABLE IF NOT EXISTS baselines (
    id              TEXT PRIMARY KEY,
    pair_id         TEXT NOT NULL,
    session_id      TEXT NOT NULL,
    created_at      INTEGER NOT NULL,
    file_count      INTEGER NOT NULL,
    is_deep_verified INTEGER NOT NULL DEFAULT 0,
    notes           TEXT,
    FOREIGN KEY (pair_id) REFERENCES folder_pairs(id) ON DELETE CASCADE,
    FOREIGN KEY (session_id) REFERENCES scan_sessions(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS sync_operations (
    id          TEXT PRIMARY KEY,
    session_id  TEXT NOT NULL,
    started_at  INTEGER NOT NULL,
    completed_at INTEGER,
    status      TEXT NOT NULL DEFAULT 'running',
    total_actions    INTEGER DEFAULT 0,
    copied_count     INTEGER DEFAULT 0,
    archived_count   INTEGER DEFAULT 0,
    skipped_count    INTEGER DEFAULT 0,
    failed_count     INTEGER DEFAULT 0,
    error_message    TEXT,
    FOREIGN KEY (session_id) REFERENCES scan_sessions(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS sync_action_log (
    id            TEXT PRIMARY KEY,
    operation_id  TEXT NOT NULL,
    relative_path TEXT NOT NULL,
    action_type   TEXT NOT NULL,
    src_path      TEXT,
    dst_path      TEXT,
    archive_path  TEXT,
    status        TEXT NOT NULL DEFAULT 'pending',
    error_message TEXT,
    executed_at   INTEGER,
    verified      INTEGER DEFAULT 0,
    FOREIGN KEY (operation_id) REFERENCES sync_operations(id) ON DELETE CASCADE
  );
`
