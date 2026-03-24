import React, { useEffect, useState } from 'react'
import type { ScanSessionRow } from '../../electron/main/types'
import Icon from '../components/ui/Icon'
import { formatDateTime, formatDuration, formatNumber, formatRelativeDate } from '../lib/format'

interface HistoryPageProps {
  initialPairId?: string
  onViewCompare: (sessionId: string) => void
  onSyncPreview: (sessionId: string) => void
}

export default function HistoryPage({
  initialPairId,
  onViewCompare,
  onSyncPreview,
}: HistoryPageProps): React.JSX.Element {
  const [sessions, setSessions] = useState<ScanSessionRow[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    window.api.history
      .sessions({ pairId: initialPairId, limit: 100 })
      .then((data) => {
        const result = data as { rows: ScanSessionRow[]; total: number }
        const arr = result.rows ?? []
        setSessions(arr)
        if (arr.length > 0) setSelectedId(arr[0].id)
      })
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [initialPairId])

  const selected = sessions.find((s) => s.id === selectedId) ?? null

  return (
    <div className="flex-1 flex overflow-hidden">
      {/* Left panel: session list */}
      <div className="flex-[1.5] overflow-y-auto border-r border-outline-variant/10 bg-surface">
        <div className="sticky top-0 bg-surface-container-highest z-10 px-6 py-4 border-b border-outline-variant/10">
          <h2 className="font-headline font-bold text-on-surface">Scan History</h2>
          <p className="text-xs text-on-surface-variant mt-0.5">
            {sessions.length} session{sessions.length !== 1 ? 's' : ''}
          </p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12 text-on-surface-variant">
            <Icon name="autorenew" size={20} className="animate-spin mr-2" />
            Loading...
          </div>
        ) : sessions.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
            <div className="w-16 h-16 rounded-2xl bg-surface-container flex items-center justify-center mb-4">
              <Icon name="history" size={32} className="text-outline-variant" />
            </div>
            <h3 className="font-bold text-on-surface mb-2">No history yet</h3>
            <p className="text-sm text-on-surface-variant">
              Run a scan to create your first history entry.
            </p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead className="bg-surface-container-highest sticky top-[61px] z-10">
              <tr>
                <th className="px-6 py-3 text-[10px] font-bold text-on-surface-variant uppercase tracking-widest">
                  Session
                </th>
                <th className="px-4 py-3 text-[10px] font-bold text-on-surface-variant uppercase tracking-widest text-right">
                  Files
                </th>
                <th className="px-4 py-3 text-[10px] font-bold text-on-surface-variant uppercase tracking-widest text-right">
                  Conflicts
                </th>
                <th className="px-4 py-3 text-[10px] font-bold text-on-surface-variant uppercase tracking-widest text-right">
                  Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-container">
              {sessions.map((s) => {
                const isActive = s.id === selectedId
                const hasConflicts = s.conflict_count > 0
                return (
                  <tr
                    key={s.id}
                    onClick={() => setSelectedId(s.id)}
                    className={`cursor-pointer transition-all ${
                      isActive
                        ? 'bg-blue-50/40 border-l-4 border-tertiary'
                        : 'hover:bg-surface-container-low/50'
                    }`}
                  >
                    <td className="px-6 py-4">
                      <div className="text-sm font-semibold text-on-surface">
                        {formatDateTime(s.started_at)}
                      </div>
                      <div className="text-xs text-on-surface-variant mt-0.5 flex items-center gap-2">
                        <span className="uppercase tracking-tight font-semibold">{s.scan_mode}</span>
                        <span>·</span>
                        <span>{formatRelativeDate(s.started_at)}</span>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-right">
                      <span className="text-sm font-semibold">{formatNumber(s.total_files ?? 0)}</span>
                    </td>
                    <td className="px-4 py-4 text-right">
                      {hasConflicts ? (
                        <span className="text-sm font-bold text-error">{s.conflict_count}</span>
                      ) : (
                        <span className="text-sm text-on-surface-variant">—</span>
                      )}
                    </td>
                    <td className="px-4 py-4 text-right">
                      <StatusBadge status={s.status} />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Right panel: session detail */}
      <div className="flex-1 overflow-y-auto bg-surface-container-low/30">
        {!selected ? (
          <div className="flex items-center justify-center h-full text-on-surface-variant/40">
            <div className="text-center">
              <Icon name="table_rows" size={40} className="mb-3 mx-auto" />
              <p className="text-sm">Select a session to view details</p>
            </div>
          </div>
        ) : (
          <SessionDetail
            session={selected}
            onViewCompare={() => onViewCompare(selected.id)}
            onSyncPreview={() => onSyncPreview(selected.id)}
          />
        )}
      </div>
    </div>
  )
}

function StatusBadge({ status }: { status: string }): React.JSX.Element {
  const styles: Record<string, string> = {
    completed: 'bg-secondary-container text-on-secondary-container',
    running: 'bg-tertiary-container text-on-tertiary',
    failed: 'bg-error-container/30 text-on-error-container',
    cancelled: 'bg-surface-container-high text-on-surface-variant',
  }
  return (
    <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-tight ${styles[status] ?? styles.cancelled}`}>
      {status}
    </span>
  )
}

function SessionDetail({
  session,
  onViewCompare,
  onSyncPreview,
}: {
  session: ScanSessionRow
  onViewCompare: () => void
  onSyncPreview: () => void
}): React.JSX.Element {
  const total = session.total_files ?? 0
  const nonIdentical =
    session.conflict_count +
    session.only_left_count +
    session.only_right_count +
    session.left_newer_count +
    session.right_newer_count +
    session.different_count +
    session.same_time_diff_content_count

  const identicalPct = total > 0 ? (session.identical_count / total) * 100 : 0
  const conflictPct = total > 0 ? (session.conflict_count / total) * 100 : 0
  const leftPct = total > 0 ? ((session.left_newer_count + session.only_left_count) / total) * 100 : 0
  const rightPct = total > 0 ? ((session.right_newer_count + session.only_right_count) / total) * 100 : 0

  const elapsedMs =
    session.completed_at
      ? session.completed_at - session.started_at
      : null

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2 mb-1">
          <span className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
            Scan Session
          </span>
          <StatusBadge status={session.status} />
        </div>
        <h3 className="font-headline text-xl font-bold text-on-surface">
          {formatDateTime(session.started_at)}
        </h3>
        <p className="text-sm text-on-surface-variant mt-0.5">
          {session.scan_mode} mode · {formatNumber(total)} files scanned
        </p>
      </div>

      {/* Bento stats */}
      <div className="grid grid-cols-2 gap-3">
        <BentoStat
          icon="check_circle"
          iconClass="text-secondary"
          bg="bg-secondary-container/30"
          value={formatNumber(session.identical_count)}
          label="Identical"
        />
        <BentoStat
          icon="warning"
          iconClass="text-error"
          bg="bg-error-container/20"
          value={formatNumber(session.conflict_count)}
          label="Conflicts"
        />
        <BentoStat
          icon="arrow_forward"
          iconClass="text-tertiary"
          bg="bg-tertiary/5"
          value={formatNumber(session.left_newer_count + session.only_left_count)}
          label="Left needs sync"
        />
        <BentoStat
          icon="arrow_back"
          iconClass="text-tertiary"
          bg="bg-tertiary/5"
          value={formatNumber(session.right_newer_count + session.only_right_count)}
          label="Right needs sync"
        />
      </div>

      {/* Delta diff bar */}
      <div className="space-y-2">
        <div className="flex justify-between text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">
          <span>Delta Analysis</span>
          <span>{nonIdentical} differences</span>
        </div>
        <div className="h-3 w-full bg-surface-container-high rounded-full overflow-hidden flex">
          {identicalPct > 0 && (
            <div
              className="h-full bg-secondary/30"
              style={{ width: `${identicalPct}%` }}
              title={`${identicalPct.toFixed(1)}% identical`}
            />
          )}
          {leftPct > 0 && (
            <div
              className="h-full bg-tertiary/60"
              style={{ width: `${leftPct}%` }}
              title={`${leftPct.toFixed(1)}% left changes`}
            />
          )}
          {rightPct > 0 && (
            <div
              className="h-full bg-tertiary-fixed-dim/60"
              style={{ width: `${rightPct}%` }}
              title={`${rightPct.toFixed(1)}% right changes`}
            />
          )}
          {conflictPct > 0 && (
            <div
              className="h-full bg-error/70"
              style={{ width: `${conflictPct}%` }}
              title={`${conflictPct.toFixed(1)}% conflicts`}
            />
          )}
        </div>
        <div className="flex gap-4 text-[10px]">
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-secondary/30" /> Identical</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-tertiary/60" /> Left</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-tertiary-fixed-dim/60" /> Right</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-error/70" /> Conflict</span>
        </div>
      </div>

      {/* Timing */}
      <div className="grid grid-cols-2 gap-3 text-sm">
        <div className="bg-surface-container-lowest rounded-lg p-3">
          <div className="text-[10px] font-bold uppercase tracking-widest text-on-surface-variant mb-1">Duration</div>
          <div className="font-semibold">{formatDuration(elapsedMs)}</div>
        </div>
        <div className="bg-surface-container-lowest rounded-lg p-3">
          <div className="text-[10px] font-bold uppercase tracking-widest text-on-surface-variant mb-1">Mode</div>
          <div className="font-semibold capitalize">{session.scan_mode}</div>
        </div>
      </div>

      {/* Conflict warning */}
      {session.conflict_count > 0 && (
        <div className="p-4 bg-error-container/15 rounded-xl border border-error-container/25 flex items-start gap-3">
          <Icon name="warning" size={18} className="text-error mt-0.5 flex-shrink-0" filled />
          <div>
            <div className="text-sm font-bold text-on-error-container">
              {session.conflict_count} conflict{session.conflict_count !== 1 ? 's' : ''} detected
            </div>
            <div className="text-xs text-on-error-container/70 mt-0.5">
              Files modified on both sides — manual review required before syncing.
            </div>
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="space-y-2.5">
        <button
          onClick={onViewCompare}
          className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-surface-container-lowest border border-outline-variant/20 rounded-xl text-sm font-semibold hover:bg-surface-container-low transition-colors"
        >
          <Icon name="table_rows" size={16} />
          View Comparison Table
        </button>
        {session.status === 'completed' && nonIdentical > 0 && (
          <button
            onClick={onSyncPreview}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-primary to-primary-dim text-on-primary rounded-xl text-sm font-bold shadow-sm hover:translate-y-[-1px] active:translate-y-0 transition-all"
          >
            <Icon name="sync_saved_locally" size={16} filled />
            Preview Sync
          </button>
        )}
      </div>
    </div>
  )
}

function BentoStat({
  icon,
  iconClass,
  bg,
  value,
  label,
}: {
  icon: string
  iconClass: string
  bg: string
  value: string
  label: string
}): React.JSX.Element {
  return (
    <div className={`${bg} rounded-lg p-4 flex flex-col items-center text-center border border-outline-variant/10`}>
      <Icon name={icon} size={20} className={`${iconClass} mb-1`} filled />
      <div className="text-2xl font-bold text-on-surface">{value}</div>
      <div className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">{label}</div>
    </div>
  )
}
