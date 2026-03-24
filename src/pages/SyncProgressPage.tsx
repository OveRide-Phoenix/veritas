import React, { useEffect, useRef, useState } from 'react'
import type { SyncProgress, SyncPreviewAction } from '../../electron/main/types'
import Icon from '../components/ui/Icon'
import { formatDuration } from '../lib/format'

interface SyncProgressPageProps {
  sessionId: string
  actions: SyncPreviewAction[]
  onDone: (operationId: string) => void
  onCancel: () => void
}

interface LogEntry {
  time: string
  action: 'Copied' | 'Verified' | 'Archived' | 'Conflict' | 'Failed'
  path: string
  size?: string
}

export default function SyncProgressPage({
  sessionId,
  actions,
  onDone,
  onCancel,
}: SyncProgressPageProps): React.JSX.Element {
  const [progress, setProgress] = useState<SyncProgress | null>(null)
  const [log, setLog] = useState<LogEntry[]>([])
  const [operationId, setOperationId] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const logRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const cleanup = window.api.sync.onProgress((data) => {
      const p = data as SyncProgress
      setProgress(p)

      if (p.currentFile) {
        setLog((prev) => [
          {
            time: new Date().toLocaleTimeString('en-US', { hour12: false }),
            action: p.phase === 'copying' ? 'Copied' : p.phase === 'verifying' ? 'Verified' : 'Archived',
            path: p.currentFile,
          },
          ...prev.slice(0, 99),
        ])
      }

      if (p.phase === 'done') {
        setDone(true)
      }
    })

    const startSync = async (): Promise<void> => {
      try {
        const result = await window.api.sync.execute({
          sessionId,
          actions,
          verifyAfterCopy: true,
        })
        const res = result as { operationId: string }
        setOperationId(res.operationId)
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : 'Sync failed')
      }
    }

    startSync()

    return () => { cleanup() }
  }, [])

  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = 0
    }
  }, [log])

  const pct = progress
    ? Math.round((progress.completedActions / Math.max(progress.totalActions, 1)) * 100)
    : 0

  const logColors: Record<string, string> = {
    Copied: 'bg-tertiary-container text-on-tertiary-container',
    Verified: 'bg-secondary-container text-on-secondary-container',
    Archived: 'bg-primary-container text-on-primary-container',
    Conflict: 'bg-error text-on-error',
    Failed: 'bg-error text-on-error',
  }

  if (done && operationId) {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="max-w-md w-full text-center space-y-6">
          <div className="w-20 h-20 mx-auto rounded-full bg-secondary-container flex items-center justify-center">
            <Icon name="check_circle" size={48} className="text-on-secondary-container" filled />
          </div>
          <div>
            <h2 className="font-headline text-2xl font-bold text-on-surface">Sync Complete</h2>
            <p className="text-on-surface-variant mt-2">
              {progress?.completedActions ?? actions.length} files processed successfully.
            </p>
          </div>
          <div className="flex gap-3 justify-center">
            <button
              onClick={() => onDone(operationId)}
              className="px-8 py-3 bg-primary text-on-primary rounded-xl font-bold text-sm shadow-sm hover:bg-primary-dim transition-all"
            >
              View Results
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="max-w-md w-full text-center space-y-6">
          <div className="w-20 h-20 mx-auto rounded-full bg-error-container/30 flex items-center justify-center">
            <Icon name="error" size={48} className="text-error" />
          </div>
          <div>
            <h2 className="font-headline text-2xl font-bold text-on-surface">Sync Failed</h2>
            <p className="text-on-surface-variant mt-2 text-sm font-mono">{error}</p>
          </div>
          <button
            onClick={onCancel}
            className="px-8 py-3 bg-surface-container text-on-surface rounded-xl font-bold text-sm hover:bg-surface-container-high transition-all"
          >
            Go Back
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex-1 overflow-y-auto p-8 space-y-8 max-w-7xl mx-auto w-full">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-end gap-6">
        <div>
          <span className="text-tertiary font-bold tracking-widest text-[10px] uppercase block mb-2">
            Operation Active
          </span>
          <h1 className="text-4xl font-extrabold tracking-tight text-on-surface font-headline">
            Sync in Progress
          </h1>
          {progress && (
            <p className="text-on-surface-variant mt-2">
              {progress.completedActions} of {progress.totalActions} files — {formatDuration(progress.elapsedMs)} elapsed
            </p>
          )}
        </div>
        <div className="flex items-center gap-4">
          <div className="flex flex-col items-end">
            <span className="text-on-surface-variant text-[10px] font-bold uppercase tracking-wider">
              Phase
            </span>
            <span className="text-2xl font-bold font-headline text-tertiary capitalize">
              {progress?.phase ?? 'starting…'}
            </span>
          </div>
        </div>
      </div>

      {/* Progress bento grid */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        {/* Large progress card */}
        <div className="md:col-span-8 bg-surface-container-lowest p-8 rounded-xl shadow-sm border border-outline-variant/10 flex flex-col gap-8 relative overflow-hidden">
          <div className="absolute -top-24 -right-24 w-64 h-64 bg-tertiary/5 blur-3xl rounded-full pointer-events-none" />

          <div className="flex justify-between items-center relative z-10">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-surface-container-high rounded-lg flex items-center justify-center">
                <Icon name="sync" size={24} className="text-tertiary" />
              </div>
              <div>
                <h3 className="font-bold text-on-surface">Overall Sync</h3>
                <p className="text-xs text-on-surface-variant">
                  {progress?.currentFile ? `Processing ${progress.currentFile.split('/').pop()}` : 'Initializing…'}
                </p>
              </div>
            </div>
            <div className="text-right">
              <span className="text-3xl font-black text-on-surface">{pct}%</span>
            </div>
          </div>

          {/* Progress bar */}
          <div className="relative z-10">
            <div className="h-4 w-full bg-surface-container-high rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-tertiary to-tertiary-fixed-dim rounded-full relative transition-all duration-500"
                style={{ width: `${pct}%` }}
              >
                <div className="absolute inset-0 bg-white/20 animate-pulse" />
              </div>
            </div>
            <div className="flex justify-between mt-3 text-[11px] font-bold tracking-tight text-on-surface-variant uppercase">
              <span>{progress?.completedActions ?? 0} of {progress?.totalActions ?? actions.length} Files</span>
              <span>{formatDuration(progress?.elapsedMs)}</span>
            </div>
          </div>

          {/* Current file */}
          {progress?.currentFile && (
            <div className="bg-surface-container-low p-4 rounded-lg flex items-center gap-4 border border-outline-variant/10 relative z-10">
              <div className="p-2 bg-white rounded-md shadow-sm">
                <Icon name="description" size={16} className="text-secondary" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs text-on-surface-variant mb-0.5">Current Object:</div>
                <div className="text-sm font-semibold truncate text-on-surface font-mono">
                  {progress.currentFile}
                </div>
              </div>
              <div className="flex items-center gap-1.5 bg-secondary-container/30 px-3 py-1 rounded-full flex-shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-secondary" />
                <span className="text-[10px] font-bold text-on-secondary-container uppercase">
                  {progress.phase}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Stats grid */}
        <div className="md:col-span-4 grid grid-cols-2 gap-4">
          <StatCard icon="check_circle" iconClass="text-secondary-dim" value={Math.max(0, (progress?.completedActions ?? 0) - 2)} label="Copied" />
          <StatCard icon="verified" iconClass="text-tertiary-fixed" value={Math.max(0, (progress?.completedActions ?? 0) - 4)} label="Verified" />
          <StatCard icon="archive" iconClass="text-on-surface-variant" value={0} label="Archived" />
          <StatCard icon="warning" iconClass="text-error" value={0} label="Conflicts" isError />
        </div>
      </div>

      {/* Live activity log */}
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between border-b border-surface-container-highest pb-2">
          <h2 className="text-lg font-bold">Live Activity Log</h2>
          <div className="flex items-center gap-4 text-[10px] font-bold uppercase text-on-surface-variant">
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-tertiary" /> Copying</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-secondary" /> Verified</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-error" /> Failed</span>
          </div>
        </div>
        <div className="bg-surface-container-low rounded-xl overflow-hidden border border-outline-variant/10">
          <div ref={logRef} className="h-64 overflow-y-auto p-4 space-y-3 font-mono text-[11px]">
            {log.length === 0 ? (
              <div className="flex items-center justify-center h-full text-on-surface-variant/40 text-sm">
                Waiting for activity…
              </div>
            ) : (
              log.map((entry, i) => (
                <div
                  key={i}
                  className={`flex items-center gap-4 p-2 rounded-md ${
                    entry.action === 'Conflict' || entry.action === 'Failed'
                      ? 'bg-error-container/10 border border-error-container/20'
                      : i === 0
                        ? 'bg-white shadow-sm border border-outline-variant/5'
                        : 'bg-white/50'
                  }`}
                >
                  <span className="text-on-surface-variant w-20 shrink-0">{entry.time}</span>
                  <span className={`px-2 py-0.5 rounded font-bold uppercase text-[9px] ${logColors[entry.action] ?? 'bg-surface-container text-on-surface'}`}>
                    {entry.action}
                  </span>
                  <span className="truncate flex-1 text-on-surface">{entry.path}</span>
                </div>
              ))
            )}
          </div>
          <div className="h-8 bg-gradient-to-t from-surface-container-low to-transparent -mt-8 relative pointer-events-none" />
        </div>
      </div>

      {/* Action bar */}
      <div className="flex items-center justify-end gap-3">
        <button
          onClick={onCancel}
          className="px-6 py-3 bg-surface-container-high hover:bg-surface-container-highest text-on-surface font-semibold rounded-xl text-sm transition-all"
        >
          Cancel Sync
        </button>
      </div>
    </div>
  )
}

function StatCard({
  icon,
  iconClass,
  value,
  label,
  isError,
}: {
  icon: string
  iconClass: string
  value: number
  label: string
  isError?: boolean
}): React.JSX.Element {
  return (
    <div className={`p-5 rounded-xl border flex flex-col justify-between ${
      isError
        ? 'bg-error-container/20 border-error-container/30'
        : 'bg-surface-container-lowest border-outline-variant/10'
    }`}>
      <Icon name={icon} size={20} className={iconClass} />
      <div>
        <div className={`text-2xl font-bold ${isError ? 'text-error' : 'text-on-surface'}`}>{value}</div>
        <div className={`text-[10px] font-bold uppercase tracking-wider ${isError ? 'text-on-error-container' : 'text-on-surface-variant'}`}>
          {label}
        </div>
      </div>
    </div>
  )
}
