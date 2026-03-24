import React, { useEffect, useRef, useState } from 'react'
import type { ScanProgress, CompareMode, ScanSessionRow } from '../../electron/main/types'
import Icon from '../components/ui/Icon'
import { formatCountdown, formatDuration, formatNumber } from '../lib/format'

interface ScanProgressPageProps {
  pairId: string
  sessionId: string
  mode: CompareMode
  onComplete: (sessionId: string) => void
  onCancel: () => void
}

export default function ScanProgressPage({
  pairId,
  sessionId,
  mode,
  onComplete,
  onCancel,
}: ScanProgressPageProps): React.JSX.Element {
  const [progress, setProgress] = useState<ScanProgress | null>(null)
  const [cancelled, setCancelled] = useState(false)
  const completedRef = useRef(false)

  const triggerComplete = (sid: string): void => {
    if (completedRef.current) return
    completedRef.current = true
    onComplete(sid)
  }

  useEffect(() => {
    // Race condition fix: check if scan already completed before we mounted
    window.api.history
      .sessions({ pairId, limit: 5 })
      .then((data) => {
        const result = data as { rows: ScanSessionRow[]; total: number }
        const session = result.rows?.find((s) => s.id === sessionId)
        if (session?.status === 'completed' || session?.status === 'failed') {
          triggerComplete(sessionId)
        }
      })
      .catch(() => {})

    const cleanup = window.api.scan.onProgress((data) => {
      const p = data as ScanProgress
      if (p.sessionId !== sessionId) return
      setProgress(p)

      if (p.phase === 'done') {
        triggerComplete(sessionId)
      }
    })

    return () => { cleanup() }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId])

  const handleCancel = async (): Promise<void> => {
    setCancelled(true)
    try {
      await window.api.scan.cancel(sessionId)
    } catch (e) {
      console.error(e)
    }
    onCancel()
  }

  const pct =
    progress?.phase === 'done'
      ? 100
      : progress && progress.totalFiles > 0
        ? Math.min(Math.round((progress.scannedFiles / progress.totalFiles) * 100), 99)
        : 0

  const phaseLabel: Record<string, string> = {
    scanning: 'Scanning',
    comparing: 'Comparing',
    hashing: 'Deep Verification',
    saving: 'Saving Results',
    done: 'Complete',
  }

  const title = mode === 'deep' ? 'Deep Verification in Progress' : 'Scanning in Progress'

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-surface/40 backdrop-blur-sm p-6 lg:p-12">
      {/* Background decoration */}
      <div className="fixed inset-0 -z-10 pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-tertiary/10 blur-[120px] rounded-full" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-secondary/10 blur-[120px] rounded-full" />
      </div>

      <div className="w-full max-w-4xl flex flex-col gap-8">
        {/* Header */}
        <div className="text-center space-y-2">
          <h2 className="font-headline text-3xl font-extrabold tracking-tight text-on-surface">
            {title}
          </h2>
          <p className="font-body text-on-surface-variant flex items-center justify-center gap-2">
            <Icon name="security" size={14} className="text-secondary" filled />
            {mode === 'deep'
              ? 'Verifying file contents locally using SHA-256.'
              : 'Scanning files and comparing metadata.'}
          </p>
        </div>

        {/* Progress card */}
        <div className="bg-surface-container-lowest rounded-xl shadow-ambient border border-outline-variant/15 p-8 flex flex-col gap-8">
          {/* Progress header */}
          <div className="space-y-4">
            <div className="flex justify-between items-end">
              <div className="flex flex-col">
                <span className="font-label text-xs uppercase tracking-widest text-on-surface-variant font-semibold">
                  {progress ? phaseLabel[progress.phase] ?? 'Processing' : 'Starting…'}
                </span>
                <span className="font-headline text-5xl font-black text-on-surface">
                  {pct}
                  <span className="text-2xl font-bold text-on-surface-variant ml-1">%</span>
                </span>
              </div>
              <div className="text-right">
                {progress?.estimatedRemainingMs != null && progress.estimatedRemainingMs > 0 ? (
                  <span className="font-body text-sm text-on-surface-variant">
                    Estimated remaining:{' '}
                    <span className="text-on-surface font-semibold">
                      {formatCountdown(progress.estimatedRemainingMs)}
                    </span>
                  </span>
                ) : progress?.elapsedMs ? (
                  <span className="font-body text-sm text-on-surface-variant">
                    Elapsed:{' '}
                    <span className="text-on-surface font-semibold">
                      {formatDuration(progress.elapsedMs)}
                    </span>
                  </span>
                ) : null}
              </div>
            </div>

            {/* Diff-bar */}
            <div className="h-4 w-full bg-surface-container-high rounded-full overflow-hidden">
              <div
                className="h-full progress-pulse rounded-full shadow-[0_0_12px_rgba(55,132,247,0.4)] transition-all duration-1000"
                style={{ width: `${Math.max(pct, 2)}%` }}
              />
            </div>
          </div>

          {/* Current file */}
          {progress?.currentFile ? (
            <div className="bg-surface-container-low rounded-lg p-4 border border-outline-variant/10">
              <div className="flex items-center gap-3">
                <Icon name="description" size={18} className="text-tertiary flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-on-surface-variant uppercase tracking-tight">
                    {mode === 'deep' ? 'Currently Hashing' : 'Currently Scanning'}
                  </p>
                  <p className="text-sm font-medium text-on-surface truncate font-mono">
                    {progress.currentFile}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-surface-container-low rounded-lg p-4 border border-outline-variant/10 flex items-center gap-3">
              <div className="w-4 h-4 rounded-full border-2 border-tertiary border-t-transparent animate-spin" />
              <span className="text-sm text-on-surface-variant">
                {cancelled ? 'Cancelling…' : 'Initializing scan engine…'}
              </span>
            </div>
          )}

          {/* Stats grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <StatCell
              icon="check_circle"
              label="Scanned"
              value={formatNumber(progress?.scannedFiles ?? 0)}
              bg="bg-secondary-container/30"
              border="border-secondary-container/50"
              iconClass="text-secondary"
            />
            <StatCell
              icon="fingerprint"
              label="Hashed"
              value={formatNumber(progress?.hashedFiles ?? 0)}
              bg="bg-tertiary-container/10"
              border="border-tertiary-container/20"
              iconClass="text-tertiary"
            />
            <StatCell
              icon="schedule"
              label="Total"
              value={formatNumber(progress?.totalFiles ?? 0)}
              bg="bg-surface-container-high"
              border="border-outline-variant/20"
              iconClass="text-on-surface-variant"
            />
            <StatCell
              icon="timer"
              label="Elapsed"
              value={formatDuration(progress?.elapsedMs)}
              bg="bg-surface-container-high"
              border="border-outline-variant/20"
              iconClass="text-on-surface-variant"
            />
          </div>

          {/* Footer */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-outline-variant/10">
            <div className="flex gap-6">
              <div className="flex flex-col">
                <span className="text-[10px] font-bold text-on-surface-variant uppercase tracking-widest">
                  Files Scanned
                </span>
                <span className="text-sm font-semibold">
                  {formatNumber(progress?.scannedFiles ?? 0)} / {formatNumber(progress?.totalFiles ?? 0)}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-[10px] font-bold text-on-surface-variant uppercase tracking-widest">
                  Phase
                </span>
                <span className="text-sm font-semibold capitalize">
                  {progress?.phase ?? 'starting'}
                </span>
              </div>
            </div>
            <div className="flex gap-3">
              <button
                onClick={handleCancel}
                disabled={cancelled}
                className="flex items-center gap-2 px-5 py-2.5 rounded-lg font-semibold text-sm border border-error/30 text-error hover:bg-error-container/10 transition-colors disabled:opacity-50"
              >
                <Icon name="close" size={16} />
                {cancelled ? 'Cancelling…' : 'Cancel'}
              </button>
            </div>
          </div>
        </div>

        {/* Trust message */}
        <div className="flex items-center justify-center gap-3 py-4 bg-surface-container-low/50 rounded-xl border border-outline-variant/10">
          <Icon name="shield_lock" size={18} className="text-secondary" filled />
          <p className="text-sm font-medium text-on-surface-variant">
            No files are uploaded. Verification happens entirely on this device.
          </p>
        </div>
      </div>
    </div>
  )
}

function StatCell({
  icon,
  label,
  value,
  bg,
  border,
  iconClass,
}: {
  icon: string
  label: string
  value: string
  bg: string
  border: string
  iconClass: string
}): React.JSX.Element {
  return (
    <div className={`flex flex-col items-center justify-center p-4 ${bg} rounded-lg border ${border}`}>
      <Icon name={icon} size={18} className={`${iconClass} mb-1`} filled />
      <span className="text-2xl font-bold text-on-surface">{value}</span>
      <span className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">{label}</span>
    </div>
  )
}
