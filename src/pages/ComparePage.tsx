import React, { useEffect, useState, useCallback } from 'react'
import type { ComparisonRow, ScanSessionRow, ComparisonStatus } from '../../electron/main/types'
import Icon from '../components/ui/Icon'
import { formatBytes, formatDateTime, formatRelativeDate } from '../lib/format'

interface ComparePageProps {
  sessionId: string | null
  onSyncPreview: (sessionId: string) => void
  onNewScan: () => void
}

type FilterStatus = 'all' | ComparisonStatus

const STATUS_META: Record<ComparisonStatus, { label: string; color: string; icon: string }> = {
  identical: { label: 'Identical', color: 'text-secondary bg-secondary-container/40', icon: 'check_circle' },
  only_left: { label: 'Only Left', color: 'text-tertiary bg-tertiary/8', icon: 'drive_export' },
  only_right: { label: 'Only Right', color: 'text-tertiary bg-tertiary/8', icon: 'drive_import' },
  left_newer: { label: 'Left Newer', color: 'text-tertiary bg-tertiary/8', icon: 'arrow_forward' },
  right_newer: { label: 'Right Newer', color: 'text-tertiary bg-tertiary/8', icon: 'arrow_back' },
  different: { label: 'Different', color: 'text-on-surface bg-surface-container-high', icon: 'difference' },
  same_content_diff_time: { label: 'Same Content', color: 'text-secondary bg-secondary-container/30', icon: 'schedule' },
  conflict: { label: 'Conflict', color: 'text-error bg-error-container/20', icon: 'warning' },
  needs_verification: { label: 'Needs Hash', color: 'text-on-surface-variant bg-surface-container', icon: 'fingerprint' },
}

const FILTERS: { status: FilterStatus; label: string }[] = [
  { status: 'all', label: 'All' },
  { status: 'conflict', label: 'Conflicts' },
  { status: 'left_newer', label: 'Left Newer' },
  { status: 'right_newer', label: 'Right Newer' },
  { status: 'only_left', label: 'Only Left' },
  { status: 'only_right', label: 'Only Right' },
  { status: 'different', label: 'Different' },
  { status: 'identical', label: 'Identical' },
]

export default function ComparePage({
  sessionId,
  onSyncPreview,
  onNewScan,
}: ComparePageProps): React.JSX.Element {
  const [session, setSession] = useState<ScanSessionRow | null>(null)
  const [rows, setRows] = useState<ComparisonRow[]>([])
  const [filter, setFilter] = useState<FilterStatus>('all')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(false)
  const [offset, setOffset] = useState(0)
  const [hasMore, setHasMore] = useState(false)
  const LIMIT = 200

  const loadSession = useCallback(async (): Promise<void> => {
    if (!sessionId) return
    try {
      const s = await window.api.compare.getSession(sessionId) as { session: ScanSessionRow } | null
      if (s?.session) setSession(s.session)
    } catch (e) {
      console.error(e)
    }
  }, [sessionId])

  const loadRows = useCallback(async (newOffset: number, reset: boolean): Promise<void> => {
    if (!sessionId) return
    setLoading(true)
    try {
      const data = await window.api.compare.list({
        sessionId,
        status: filter === 'all' ? undefined : filter,
        search: search || undefined,
        limit: LIMIT + 1,
        offset: newOffset,
      })
      const { rows: arr } = data as { rows: ComparisonRow[]; total: number }
      const hasMoreRows = arr.length > LIMIT
      const slice = hasMoreRows ? arr.slice(0, LIMIT) : arr
      setRows(reset ? slice : (prev) => [...prev, ...slice])
      setHasMore(hasMoreRows)
      setOffset(newOffset + slice.length)
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }, [sessionId, filter, search])

  useEffect(() => {
    loadSession()
  }, [loadSession])

  useEffect(() => {
    setOffset(0)
    loadRows(0, true)
  }, [sessionId, filter, search])

  if (!sessionId) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-6 text-center p-8">
        <div className="w-20 h-20 rounded-2xl bg-surface-container flex items-center justify-center">
          <Icon name="compare_arrows" size={40} className="text-outline-variant" />
        </div>
        <div>
          <h2 className="font-headline text-xl font-bold text-on-surface mb-2">
            No comparison loaded
          </h2>
          <p className="text-sm text-on-surface-variant max-w-sm">
            Run a scan on a folder pair to see comparison results here.
          </p>
        </div>
        <button
          onClick={onNewScan}
          className="px-6 py-2.5 bg-primary text-on-primary rounded-xl text-sm font-bold shadow-sm hover:bg-primary-dim transition-all"
        >
          Go to Dashboard
        </button>
      </div>
    )
  }

  const nonIdentical =
    session
      ? (session.conflict_count || 0) +
        (session.only_left_count || 0) +
        (session.only_right_count || 0) +
        (session.left_newer_count || 0) +
        (session.right_newer_count || 0) +
        (session.different_count || 0)
      : 0

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* Session summary bar */}
      {session && (
        <div className="px-6 py-4 bg-surface-container-lowest border-b border-outline-variant/10 flex items-center gap-6 flex-shrink-0">
          <div className="flex items-center gap-2">
            <Icon name="check_circle" size={16} className="text-secondary" filled />
            <span className="text-sm font-semibold text-on-surface">
              {(session.identical_count ?? 0).toLocaleString()} identical
            </span>
          </div>
          {(session.conflict_count ?? 0) > 0 && (
            <div className="flex items-center gap-2">
              <Icon name="warning" size={16} className="text-error" filled />
              <span className="text-sm font-semibold text-error">
                {session.conflict_count} conflicts
              </span>
            </div>
          )}
          <div className="flex items-center gap-2">
            <Icon name="difference" size={16} className="text-on-surface-variant" />
            <span className="text-sm text-on-surface-variant">
              {nonIdentical} differences
            </span>
          </div>
          <div className="text-[11px] text-on-surface-variant ml-auto">
            Scanned {formatRelativeDate(session.started_at)} · {session.scan_mode} mode
          </div>
          {nonIdentical > 0 && (
            <button
              onClick={() => onSyncPreview(sessionId)}
              className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-primary to-primary-dim text-on-primary rounded-lg text-sm font-bold shadow-sm hover:scale-[1.02] active:scale-[0.98] transition-all"
            >
              Preview Sync
              <Icon name="chevron_right" size={16} />
            </button>
          )}
        </div>
      )}

      {/* Filters + search */}
      <div className="px-6 py-3 border-b border-outline-variant/8 bg-surface flex items-center gap-4 flex-shrink-0">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          {FILTERS.map(({ status, label }) => (
            <button
              key={status}
              onClick={() => setFilter(status)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all ${
                filter === status
                  ? 'bg-tertiary text-on-tertiary shadow-sm'
                  : 'text-on-surface-variant hover:bg-surface-container-high'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="relative ml-auto flex-shrink-0">
          <Icon name="search" size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by path..."
            className="pl-8 pr-4 py-1.5 bg-surface-container-high border-none rounded-lg text-xs focus:ring-2 focus:ring-tertiary/40 outline-none w-52"
          />
        </div>
      </div>

      {/* Table */}
      <div className="flex-1 overflow-y-auto">
        {rows.length === 0 && !loading ? (
          <div className="flex flex-col items-center justify-center py-16 text-on-surface-variant gap-4">
            <Icon name="search_off" size={40} className="opacity-40" />
            <div className="text-sm">
              {filter !== 'all' ? 'No files match this filter.' : 'No comparison data.'}
            </div>
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 bg-surface-container-highest z-10">
              <tr>
                <th className="px-6 py-3 text-[10px] font-bold text-on-surface-variant uppercase tracking-widest">
                  Relative Path
                </th>
                <th className="px-4 py-3 text-[10px] font-bold text-on-surface-variant uppercase tracking-widest w-36">
                  Status
                </th>
                <th className="px-4 py-3 text-[10px] font-bold text-on-surface-variant uppercase tracking-widest w-28 text-right">
                  Left Size
                </th>
                <th className="px-4 py-3 text-[10px] font-bold text-on-surface-variant uppercase tracking-widest w-36 text-right">
                  Left Modified
                </th>
                <th className="px-4 py-3 text-[10px] font-bold text-on-surface-variant uppercase tracking-widest w-28 text-right">
                  Right Size
                </th>
                <th className="px-4 py-3 text-[10px] font-bold text-on-surface-variant uppercase tracking-widest w-36 text-right">
                  Right Modified
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-container">
              {rows.map((row) => {
                const meta = STATUS_META[row.status]
                const isConflict = row.status === 'conflict'
                return (
                  <tr
                    key={row.id}
                    className={`transition-colors ${
                      isConflict
                        ? 'bg-error-container/5 hover:bg-error-container/10 border-l-2 border-error-container/60'
                        : 'hover:bg-surface-container-low/50'
                    }`}
                  >
                    <td className="px-6 py-3">
                      <div className="flex items-center gap-2">
                        <Icon
                          name={getFileIcon(row.relative_path)}
                          size={15}
                          className="text-on-surface-variant flex-shrink-0"
                        />
                        <span className="text-sm font-medium text-on-surface font-mono">
                          {row.relative_path}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-tight ${meta.color}`}>
                        <Icon name={meta.icon} size={11} />
                        {meta.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-on-surface-variant text-right">
                      {formatBytes(row.left_size)}
                    </td>
                    <td className="px-4 py-3 text-xs text-on-surface-variant text-right">
                      {formatDateTime(row.left_mtime ? row.left_mtime * 1000 : null)}
                    </td>
                    <td className="px-4 py-3 text-xs text-on-surface-variant text-right">
                      {formatBytes(row.right_size)}
                    </td>
                    <td className="px-4 py-3 text-xs text-on-surface-variant text-right">
                      {formatDateTime(row.right_mtime ? row.right_mtime * 1000 : null)}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}

        {/* Load more */}
        {hasMore && !loading && (
          <div className="flex justify-center py-6">
            <button
              onClick={() => loadRows(offset, false)}
              className="px-6 py-2.5 text-sm font-semibold text-tertiary hover:bg-tertiary/5 rounded-lg transition-colors"
            >
              Load more results
            </button>
          </div>
        )}

        {loading && (
          <div className="flex items-center justify-center py-8 text-on-surface-variant">
            <Icon name="autorenew" size={20} className="animate-spin mr-2" />
            <span className="text-sm">Loading...</span>
          </div>
        )}
      </div>
    </div>
  )
}

function getFileIcon(path: string): string {
  const ext = path.split('.').pop()?.toLowerCase()
  if (!ext) return 'folder'
  if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'heic'].includes(ext)) return 'image'
  if (['mp4', 'mov', 'avi', 'mkv'].includes(ext)) return 'movie'
  if (['mp3', 'wav', 'aac', 'flac'].includes(ext)) return 'audio_file'
  if (['pdf'].includes(ext)) return 'picture_as_pdf'
  if (['zip', 'tar', 'gz', 'rar', '7z'].includes(ext)) return 'folder_zip'
  if (['js', 'ts', 'tsx', 'jsx', 'py', 'go', 'rs', 'c', 'cpp', 'h'].includes(ext)) return 'code'
  return 'description'
}
