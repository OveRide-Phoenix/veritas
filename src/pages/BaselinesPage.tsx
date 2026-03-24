import React, { useEffect, useState } from 'react'
import type { BaselineRow, FolderPair } from '../../electron/main/types'
import Icon from '../components/ui/Icon'
import { formatDate, formatNumber, formatBytes } from '../lib/format'

interface BaselineWithPair extends BaselineRow {
  pair?: FolderPair
}

export default function BaselinesPage(): React.JSX.Element {
  const [baselines, setBaselines] = useState<BaselineWithPair[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const load = async (): Promise<void> => {
      try {
        const pairs = (await window.api.pairs.list()) as FolderPair[]
        const results: BaselineWithPair[] = []
        for (const pair of pairs) {
          try {
            const b = (await window.api.baseline.get(pair.id)) as BaselineRow | null
            if (b) results.push({ ...b, pair })
          } catch {}
        }
        setBaselines(results)
      } catch (e) {
        console.error(e)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const handleDelete = async (pairId: string): Promise<void> => {
    if (!window.confirm('Remove this baseline? This cannot be undone.')) return
    try {
      await window.api.baseline.delete(pairId)
      setBaselines((prev) => prev.filter((b) => b.pair_id !== pairId))
    } catch (e) {
      console.error(e)
    }
  }

  return (
    <div className="flex-1 overflow-y-auto p-8 lg:p-10 bg-surface">
      <div className="max-w-6xl mx-auto space-y-10">
        {/* Header */}
        <div className="flex flex-col md:flex-row gap-6 items-start justify-between">
          <div className="flex-1 space-y-2">
            <h2 className="font-headline text-3xl font-extrabold tracking-tight text-on-surface">
              Trusted Baselines
            </h2>
            <p className="text-on-surface-variant max-w-2xl leading-relaxed">
              A snapshot of your directory's perfect state. Use these to detect unauthorized
              modifications, bit-rot, or synchronization drift with mathematical certainty.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Baseline cards */}
          <div className="lg:col-span-2 space-y-6">
            {loading ? (
              <div className="flex items-center gap-3 text-on-surface-variant py-8">
                <Icon name="autorenew" size={20} className="animate-spin" />
                Loading baselines…
              </div>
            ) : baselines.length === 0 ? (
              <div className="bg-surface-container-low rounded-xl p-12 flex flex-col items-center text-center">
                <div className="w-16 h-16 rounded-2xl bg-surface-container flex items-center justify-center mb-4">
                  <Icon name="verified_user" size={32} className="text-outline-variant" />
                </div>
                <h3 className="font-headline font-bold text-lg mb-2">No baselines yet</h3>
                <p className="text-sm text-on-surface-variant max-w-sm">
                  After a deep scan, you can mark a session as the trusted baseline for a folder pair.
                </p>
              </div>
            ) : (
              baselines.map((baseline) => (
                <BaselineCard
                  key={baseline.id}
                  baseline={baseline}
                  onDelete={() => handleDelete(baseline.pair_id)}
                />
              ))
            )}
          </div>

          {/* Side panel */}
          <div className="space-y-6">
            {/* Explanation */}
            <div className="glass-panel p-6 rounded-2xl border border-white/40 shadow-xl relative overflow-hidden">
              <div className="absolute -top-10 -right-10 w-32 h-32 bg-tertiary/5 rounded-full blur-3xl pointer-events-none" />
              <div className="relative z-10">
                <div className="w-10 h-10 bg-tertiary text-on-tertiary rounded-lg flex items-center justify-center mb-4">
                  <Icon name="info" size={20} />
                </div>
                <h4 className="font-headline font-bold text-lg mb-3">What is a Baseline?</h4>
                <div className="space-y-4 text-sm text-on-surface-variant leading-relaxed">
                  <p>
                    A <strong>Baseline</strong> is a cryptographically-verified snapshot that Veritas
                    recognizes as the "True Source."
                  </p>
                  <ul className="space-y-3">
                    {[
                      ['check_circle', 'Immutable Reference: Even if both folders change, the baseline remains as your anchor.'],
                      ['check_circle', 'Drift Detection: Instantly spot when files change outside of approved sync windows.'],
                      ['check_circle', 'Integrity Check: Verify bit-perfect restoration after a hardware failure.'],
                    ].map(([icon, text]) => (
                      <li key={text} className="flex gap-2">
                        <Icon name={icon} size={14} className="text-tertiary flex-shrink-0 mt-0.5" />
                        <span>{text}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            {/* Storage health */}
            <div className="bg-surface-container p-6 rounded-2xl space-y-4">
              <h4 className="font-headline font-bold text-sm uppercase tracking-widest text-on-surface-variant">
                Storage Health
              </h4>
              <div className="space-y-4">
                <div className="space-y-2">
                  <div className="flex justify-between text-xs font-semibold">
                    <span>Baselines stored</span>
                    <span>{baselines.length}</span>
                  </div>
                  <div className="h-2 w-full bg-surface-container-high rounded-full overflow-hidden">
                    <div
                      className="h-full bg-tertiary rounded-full"
                      style={{ width: `${Math.min(baselines.length * 10, 100)}%` }}
                    />
                  </div>
                </div>
                <div className="p-4 bg-surface-container-lowest rounded-xl flex items-center gap-3">
                  <Icon name="storage" size={20} className="text-secondary" />
                  <div>
                    <p className="text-xs font-bold">Local Storage</p>
                    <p className="text-[10px] text-on-surface-variant">
                      All baselines stored in your local database.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function BaselineCard({
  baseline,
  onDelete,
}: {
  baseline: BaselineWithPair
  onDelete: () => void
}): React.JSX.Element {
  return (
    <div className="bg-surface-container-lowest rounded-xl p-6 shadow-sm border border-outline-variant/10 group hover:border-tertiary/30 transition-all duration-300">
      <div className="flex justify-between items-start mb-6">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-secondary-container flex items-center justify-center text-on-secondary-container">
            <Icon name="storage" size={24} />
          </div>
          <div>
            <h3 className="font-headline font-bold text-lg">{baseline.pair?.name ?? 'Unknown Pair'}</h3>
            <p className="text-xs text-on-surface-variant font-medium font-mono">
              {baseline.pair?.left_root ?? '—'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`px-3 py-1 text-[11px] font-bold rounded-full uppercase tracking-wider ${
              baseline.is_deep_verified
                ? 'bg-secondary-container text-on-secondary-container'
                : 'bg-surface-container text-on-surface-variant'
            }`}
          >
            {baseline.is_deep_verified ? 'Deep Verified' : 'Quick Scan'}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="bg-surface-container-low p-3 rounded-lg">
          <p className="text-[10px] uppercase text-on-surface-variant font-bold mb-1">Created</p>
          <p className="text-sm font-semibold">{formatDate(baseline.created_at)}</p>
        </div>
        <div className="bg-surface-container-low p-3 rounded-lg">
          <p className="text-[10px] uppercase text-on-surface-variant font-bold mb-1">File Count</p>
          <p className="text-sm font-semibold">{formatNumber(baseline.file_count)} items</p>
        </div>
        <div className="bg-surface-container-low p-3 rounded-lg">
          <p className="text-[10px] uppercase text-on-surface-variant font-bold mb-1">Notes</p>
          <p className="text-sm font-semibold truncate">{baseline.notes ?? '—'}</p>
        </div>
      </div>

      <div className="flex gap-2 pt-4 border-t border-surface-container">
        <button
          onClick={onDelete}
          className="w-10 h-10 flex items-center justify-center text-on-surface-variant hover:text-error hover:bg-error-container/10 rounded-lg transition-all ml-auto"
          title="Remove baseline"
        >
          <Icon name="delete" size={18} />
        </button>
      </div>
    </div>
  )
}
