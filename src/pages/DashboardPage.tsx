import React, { useEffect, useState } from 'react'
import type { FolderPair, CompareMode } from '../../electron/main/types'
import Icon from '../components/ui/Icon'
import { formatRelativeDate, formatNumber } from '../lib/format'

interface DashboardPageProps {
  onNavigatePairs: () => void
  onScanPair: (pairId: string, mode: CompareMode) => void
  onViewCompare: (sessionId: string) => void
  onViewHistory: (pairId?: string) => void
}

export default function DashboardPage({
  onNavigatePairs,
  onScanPair,
  onViewCompare,
  onViewHistory,
}: DashboardPageProps): React.JSX.Element {
  const [pairs, setPairs] = useState<FolderPair[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    window.api.pairs
      .list()
      .then((data) => setPairs(data as FolderPair[]))
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="flex items-center gap-3 text-on-surface-variant">
          <Icon name="autorenew" size={20} className="animate-spin" />
          <span className="text-sm">Loading...</span>
        </div>
      </div>
    )
  }

  if (pairs.length === 0) {
    return (
      <div className="flex-1 overflow-y-auto p-8 lg:p-12 space-y-12 bg-surface">
        {/* Primary empty state */}
        <section className="max-w-4xl mx-auto">
          <div className="bg-surface-container-low rounded-xl p-16 flex flex-col items-center text-center">
            <div className="w-24 h-24 mb-8 bg-surface-container-lowest rounded-2xl flex items-center justify-center shadow-sm relative overflow-hidden">
              <div className="absolute inset-0 opacity-5">
                <svg width="100%" height="100%">
                  <defs>
                    <pattern id="grid" width="10" height="10" patternUnits="userSpaceOnUse">
                      <path d="M 10 0 L 0 0 0 10" fill="none" stroke="currentColor" strokeWidth="0.5" />
                    </pattern>
                  </defs>
                  <rect width="100%" height="100%" fill="url(#grid)" />
                </svg>
              </div>
              <Icon name="folder_zip" size={48} className="text-outline-variant/60" />
            </div>
            <h2 className="font-headline text-2xl font-bold text-on-surface mb-3">
              Know exactly what changed.
            </h2>
            <p className="text-on-surface-variant max-w-sm mb-10 leading-relaxed text-sm">
              Connect your source and target directories to visualize differences, conflicts, and
              metadata shifts with architectural precision.
            </p>
            <button
              onClick={onNavigatePairs}
              className="px-8 py-3.5 bg-gradient-to-br from-primary to-primary-dim text-on-primary rounded-xl font-bold text-sm shadow-lg hover:shadow-xl transition-all active:scale-95 flex items-center gap-2"
            >
              <Icon name="add_circle" size={20} />
              Create your first comparison pair
            </button>
          </div>
        </section>

        {/* Status footer */}
        <footer className="max-w-4xl mx-auto pt-6 border-t border-outline-variant/10">
          <div className="flex items-center justify-between opacity-60">
            <div className="flex items-center gap-4 text-xs font-medium text-on-surface-variant">
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-secondary" />
                System Ready
              </span>
            </div>
            <p className="text-[11px] text-on-surface-variant italic">
              "Veritas provides the structural truth between data sets."
            </p>
          </div>
        </footer>
      </div>
    )
  }

  return (
    <div className="flex-1 overflow-y-auto p-6 lg:p-8 space-y-6 bg-surface">
      {/* Header */}
      <div className="flex items-end justify-between">
        <div>
          <h1 className="font-headline text-2xl font-bold text-on-surface tracking-tight">
            Dashboard
          </h1>
          <p className="text-sm text-on-surface-variant mt-0.5">
            {pairs.length} comparison pair{pairs.length !== 1 ? 's' : ''} configured
          </p>
        </div>
        <button
          onClick={onNavigatePairs}
          className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-tertiary hover:bg-tertiary/5 rounded-lg transition-colors"
        >
          <Icon name="settings" size={16} />
          Manage Pairs
        </button>
      </div>

      {/* Pair cards grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {pairs.map((pair) => (
          <PairCard
            key={pair.id}
            pair={pair}
            onScan={(mode) => onScanPair(pair.id, mode)}
            onViewCompare={pair.lastSession ? () => onViewCompare(pair.lastSession!.id) : undefined}
            onViewHistory={() => onViewHistory(pair.id)}
          />
        ))}
      </div>

      {/* Add pair card */}
      <button
        onClick={onNavigatePairs}
        className="w-full p-6 rounded-xl border-2 border-dashed border-outline-variant/40 hover:border-tertiary/40 hover:bg-tertiary/2 transition-all flex items-center justify-center gap-3 text-on-surface-variant hover:text-tertiary"
      >
        <Icon name="add_circle" size={20} />
        <span className="text-sm font-semibold">Add another comparison pair</span>
      </button>
    </div>
  )
}

interface PairCardProps {
  pair: FolderPair
  onScan: (mode: CompareMode) => void
  onViewCompare?: () => void
  onViewHistory: () => void
}

function PairCard({ pair, onScan, onViewCompare, onViewHistory }: PairCardProps): React.JSX.Element {
  const session = pair.lastSession
  const hasSession = Boolean(session)

  const statusColor =
    session?.conflict_count && session.conflict_count > 0
      ? 'text-error'
      : session?.status === 'completed'
        ? 'text-secondary'
        : 'text-on-surface-variant'

  return (
    <div className="bg-surface-container-lowest rounded-xl p-6 shadow-ambient border border-outline-variant/10 hover:border-outline-variant/25 transition-all flex flex-col gap-5">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-lg bg-secondary-container flex items-center justify-center flex-shrink-0">
            <Icon name="folder_copy" size={20} className="text-on-secondary-container" />
          </div>
          <div className="min-w-0">
            <h3 className="font-headline font-bold text-on-surface truncate">{pair.name}</h3>
            <p className="text-xs text-on-surface-variant truncate mt-0.5">{pair.compare_mode}</p>
          </div>
        </div>
        {session && (
          <span
            className={`text-[10px] font-bold uppercase tracking-wider ${statusColor}`}
          >
            {session.conflict_count ? `${session.conflict_count} conflicts` : session.status}
          </span>
        )}
      </div>

      {/* Paths */}
      <div className="space-y-1.5 text-xs text-on-surface-variant bg-surface-container-low rounded-lg p-3">
        <div className="flex items-center gap-2 truncate">
          <Icon name="folder" size={14} className="flex-shrink-0" />
          <span className="truncate font-mono">{pair.left_root}</span>
        </div>
        <div className="flex items-center gap-2 text-outline-variant/60">
          <Icon name="swap_vert" size={14} className="flex-shrink-0" />
          <span className="flex-shrink-0">↕</span>
        </div>
        <div className="flex items-center gap-2 truncate">
          <Icon name="folder" size={14} className="flex-shrink-0" />
          <span className="truncate font-mono">{pair.right_root}</span>
        </div>
      </div>

      {/* Last session stats */}
      {session ? (
        <div className="grid grid-cols-4 gap-2">
          <Stat icon="check_circle" label="Same" value={formatNumber(session.identical_count)} color="text-secondary" />
          <Stat icon="warning" label="Conflict" value={formatNumber(session.conflict_count)} color="text-error" />
          <Stat icon="arrow_forward" label="L→R" value={formatNumber(session.left_newer_count + session.only_left_count)} color="text-tertiary" />
          <Stat icon="arrow_back" label="R→L" value={formatNumber(session.right_newer_count + session.only_right_count)} color="text-tertiary" />
        </div>
      ) : (
        <div className="py-2 text-center text-xs text-on-surface-variant/60">
          No scans yet — run one to see results
        </div>
      )}

      {/* Footer */}
      <div className="flex items-center justify-between pt-2 border-t border-outline-variant/10">
        {session ? (
          <span className="text-[11px] text-on-surface-variant">
            Last scan {formatRelativeDate(session.started_at)}
          </span>
        ) : (
          <span className="text-[11px] text-on-surface-variant">Never scanned</span>
        )}

        <div className="flex items-center gap-2">
          <button
            onClick={onViewHistory}
            className="p-1.5 text-on-surface-variant hover:bg-surface-container-high rounded-md transition-colors"
            title="View history"
          >
            <Icon name="history" size={16} />
          </button>
          {onViewCompare && (
            <button
              onClick={onViewCompare}
              className="p-1.5 text-tertiary hover:bg-tertiary/8 rounded-md transition-colors"
              title="View last results"
            >
              <Icon name="table_rows" size={16} />
            </button>
          )}
          <ScanButton onScan={onScan} mode={pair.compare_mode} />
        </div>
      </div>
    </div>
  )
}

function Stat({ icon, label, value, color }: { icon: string; label: string; value: string; color: string }): React.JSX.Element {
  return (
    <div className="flex flex-col items-center p-2 bg-surface-container-low rounded-lg">
      <Icon name={icon} size={14} className={`${color} mb-0.5`} />
      <span className="text-sm font-bold text-on-surface">{value}</span>
      <span className="text-[9px] font-bold uppercase tracking-wider text-on-surface-variant">{label}</span>
    </div>
  )
}

function ScanButton({ onScan, mode }: { onScan: (m: CompareMode) => void; mode: CompareMode }): React.JSX.Element {
  const [open, setOpen] = useState(false)

  return (
    <div className="relative">
      <button
        onClick={() => onScan(mode)}
        onContextMenu={(e) => { e.preventDefault(); setOpen(true) }}
        className="flex items-center gap-1.5 px-3 py-1.5 bg-primary text-on-primary rounded-md text-xs font-bold hover:bg-primary-dim transition-all active:scale-95 shadow-sm"
      >
        <Icon name="play_arrow" size={14} filled />
        Scan
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 bottom-8 z-50 bg-white rounded-xl shadow-xl border border-outline-variant/20 py-1 w-44 overflow-hidden">
            {(['quick', 'smart', 'deep'] as CompareMode[]).map((m) => (
              <button
                key={m}
                onClick={() => { onScan(m); setOpen(false) }}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-surface-container-low transition-colors text-left"
              >
                <Icon
                  name={m === 'quick' ? 'bolt' : m === 'smart' ? 'psychology' : 'verified'}
                  size={16}
                  className="text-on-surface-variant"
                />
                <div>
                  <div className="font-semibold capitalize">{m}</div>
                  <div className="text-[10px] text-on-surface-variant">
                    {m === 'quick' ? 'mtime + size' : m === 'smart' ? 'hash if needed' : 'full SHA-256'}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
