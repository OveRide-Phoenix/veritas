import React, { useEffect, useState } from 'react'
import type { FolderPair, CompareMode, SyncMode } from '../../electron/main/types'
import Icon from '../components/ui/Icon'
import { formatRelativeDate } from '../lib/format'

interface PairsPageProps {
  onScanPair: (pairId: string, mode: CompareMode) => void
}

const COMPARE_MODE_LABELS: Record<CompareMode, string> = {
  quick: 'Quick (mtime + size)',
  smart: 'Smart (hash if needed)',
  deep: 'Deep (full SHA-256)',
}

const SYNC_MODE_LABELS: Record<SyncMode, string> = {
  verify_only: 'Verify Only',
  one_way_backup: 'One-way Backup',
  two_way_sync: 'Two-way Sync',
}

export default function PairsPage({ onScanPair }: PairsPageProps): React.JSX.Element {
  const [pairs, setPairs] = useState<FolderPair[]>([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [editingPair, setEditingPair] = useState<FolderPair | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const load = (): void => {
    setLoading(true)
    window.api.pairs
      .list()
      .then((data) => setPairs(data as FolderPair[]))
      .catch(console.error)
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  const handleDelete = async (id: string): Promise<void> => {
    if (!window.confirm('Delete this folder pair? Scan history will be preserved.')) return
    setDeletingId(id)
    try {
      await window.api.pairs.delete(id)
      load()
    } catch (e) {
      console.error(e)
    } finally {
      setDeletingId(null)
    }
  }

  const handleSaved = (): void => {
    setShowModal(false)
    setEditingPair(null)
    load()
  }

  return (
    <div className="flex-1 overflow-y-auto p-6 lg:p-8 space-y-6 bg-surface">
      {/* Header */}
      <div className="flex items-end justify-between">
        <div>
          <h1 className="font-headline text-2xl font-bold text-on-surface tracking-tight">
            Folder Pairs
          </h1>
          <p className="text-sm text-on-surface-variant mt-0.5">
            Configure the directories you want to compare and sync.
          </p>
        </div>
        <button
          onClick={() => { setEditingPair(null); setShowModal(true) }}
          className="flex items-center gap-2 px-5 py-2.5 bg-primary text-on-primary rounded-xl text-sm font-bold shadow-sm hover:bg-primary-dim transition-all active:scale-95"
        >
          <Icon name="add" size={16} />
          New Pair
        </button>
      </div>

      {/* List */}
      {loading ? (
        <div className="flex items-center justify-center py-16 text-on-surface-variant">
          <Icon name="autorenew" size={24} className="animate-spin mr-3" />
          Loading pairs...
        </div>
      ) : pairs.length === 0 ? (
        <div className="bg-surface-container-low rounded-xl p-12 flex flex-col items-center text-center">
          <div className="w-16 h-16 mb-6 bg-surface-container rounded-xl flex items-center justify-center">
            <Icon name="folder_shared" size={32} className="text-outline-variant" />
          </div>
          <h3 className="font-headline font-bold text-lg mb-2">No pairs yet</h3>
          <p className="text-sm text-on-surface-variant mb-6 max-w-sm">
            Create your first folder pair to start comparing directories.
          </p>
          <button
            onClick={() => { setEditingPair(null); setShowModal(true) }}
            className="px-6 py-2.5 bg-primary text-on-primary rounded-xl text-sm font-bold shadow-sm hover:bg-primary-dim transition-all"
          >
            Create First Pair
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {pairs.map((pair) => (
            <div
              key={pair.id}
              className="bg-surface-container-lowest rounded-xl border border-outline-variant/10 shadow-ambient hover:border-outline-variant/25 transition-all"
            >
              <div className="p-6 flex items-start gap-6">
                {/* Icon */}
                <div className="w-12 h-12 rounded-xl bg-secondary-container flex items-center justify-center flex-shrink-0">
                  <Icon name="folder_copy" size={22} className="text-on-secondary-container" />
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0 space-y-3">
                  <div className="flex items-center gap-3">
                    <h3 className="font-headline font-bold text-on-surface">{pair.name}</h3>
                    <span className="px-2 py-0.5 bg-secondary-container text-on-secondary-container text-[10px] font-bold rounded uppercase tracking-tight">
                      {SYNC_MODE_LABELS[pair.sync_mode]}
                    </span>
                    <span className="px-2 py-0.5 bg-surface-container text-on-surface-variant text-[10px] font-bold rounded uppercase tracking-tight">
                      {COMPARE_MODE_LABELS[pair.compare_mode].split(' ')[0]}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-x-8 gap-y-1 text-xs text-on-surface-variant">
                    <div className="flex items-center gap-2 min-w-0">
                      <Icon name="folder_open" size={13} className="flex-shrink-0" />
                      <span className="truncate font-mono">{pair.left_root}</span>
                    </div>
                    <div className="flex items-center gap-2 min-w-0">
                      <Icon name="folder_open" size={13} className="flex-shrink-0" />
                      <span className="truncate font-mono">{pair.right_root}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 text-[11px] text-on-surface-variant">
                    {pair.archive_replaced && (
                      <span className="flex items-center gap-1">
                        <Icon name="archive" size={12} />
                        Archive on overwrite
                      </span>
                    )}
                    {pair.lastSession && (
                      <span className="flex items-center gap-1">
                        <Icon name="schedule" size={12} />
                        Last scan {formatRelativeDate(pair.lastSession.started_at)}
                      </span>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 flex-shrink-0">
                  <button
                    onClick={() => onScanPair(pair.id, pair.compare_mode)}
                    className="flex items-center gap-1.5 px-4 py-2 bg-primary text-on-primary rounded-lg text-xs font-bold hover:bg-primary-dim transition-all active:scale-95 shadow-sm"
                  >
                    <Icon name="play_arrow" size={14} filled />
                    Scan
                  </button>
                  <button
                    onClick={() => { setEditingPair(pair); setShowModal(true) }}
                    className="p-2 text-on-surface-variant hover:bg-surface-container-high rounded-lg transition-colors"
                    title="Edit"
                  >
                    <Icon name="edit" size={16} />
                  </button>
                  <button
                    onClick={() => handleDelete(pair.id)}
                    disabled={deletingId === pair.id}
                    className="p-2 text-on-surface-variant hover:text-error hover:bg-error-container/10 rounded-lg transition-colors"
                    title="Delete"
                  >
                    <Icon name="delete" size={16} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <PairModal
          pair={editingPair}
          onClose={() => { setShowModal(false); setEditingPair(null) }}
          onSaved={handleSaved}
        />
      )}
    </div>
  )
}

interface PairModalProps {
  pair: FolderPair | null
  onClose: () => void
  onSaved: () => void
}

function PairModal({ pair, onClose, onSaved }: PairModalProps): React.JSX.Element {
  const [name, setName] = useState(pair?.name ?? '')
  const [leftRoot, setLeftRoot] = useState(pair?.left_root ?? '')
  const [rightRoot, setRightRoot] = useState(pair?.right_root ?? '')
  const [compareMode, setCompareMode] = useState<CompareMode>(pair?.compare_mode ?? 'smart')
  const [syncMode, setSyncMode] = useState<SyncMode>(pair?.sync_mode ?? 'verify_only')
  const [archiveReplaced, setArchiveReplaced] = useState(pair?.archive_replaced ?? false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const pickFolder = async (setter: (p: string) => void): Promise<void> => {
    const result = await window.api.dialog.openFolder() as string | null
    if (result) setter(result)
  }

  const handleSave = async (): Promise<void> => {
    if (!name.trim()) { setError('Name is required'); return }
    if (!leftRoot.trim()) { setError('Left folder is required'); return }
    if (!rightRoot.trim()) { setError('Right folder is required'); return }

    setSaving(true)
    setError(null)

    const payload = {
      name: name.trim(),
      left_root: leftRoot.trim(),
      right_root: rightRoot.trim(),
      compare_mode: compareMode,
      sync_mode: syncMode,
      archive_replaced: archiveReplaced,
    }

    try {
      if (pair) {
        await window.api.pairs.update(pair.id, payload)
      } else {
        await window.api.pairs.create(payload)
      }
      onSaved()
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to save pair')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden">
        {/* Header */}
        <div className="px-6 py-5 border-b border-outline-variant/10">
          <h2 className="font-headline text-xl font-bold text-on-surface">
            {pair ? 'Edit Pair' : 'New Comparison Pair'}
          </h2>
          <p className="text-sm text-on-surface-variant mt-0.5">
            Configure a folder pair for comparison and sync.
          </p>
        </div>

        {/* Body */}
        <div className="px-6 py-5 space-y-5">
          {/* Name */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
              Pair Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Project Alpha"
              className="w-full bg-surface-container-low border-none rounded-lg px-4 py-2.5 text-sm focus:ring-2 focus:ring-tertiary/40 outline-none"
            />
          </div>

          {/* Left folder */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
              Left Folder (Source)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={leftRoot}
                onChange={(e) => setLeftRoot(e.target.value)}
                placeholder="/path/to/folder"
                className="flex-1 bg-surface-container-low border-none rounded-lg px-4 py-2.5 text-sm font-mono focus:ring-2 focus:ring-tertiary/40 outline-none"
              />
              <button
                onClick={() => pickFolder(setLeftRoot)}
                className="px-4 py-2.5 bg-surface-container-high text-on-surface rounded-lg text-sm font-semibold hover:bg-surface-container-highest transition-colors"
              >
                Browse
              </button>
            </div>
          </div>

          {/* Right folder */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
              Right Folder (Target)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={rightRoot}
                onChange={(e) => setRightRoot(e.target.value)}
                placeholder="/path/to/folder"
                className="flex-1 bg-surface-container-low border-none rounded-lg px-4 py-2.5 text-sm font-mono focus:ring-2 focus:ring-tertiary/40 outline-none"
              />
              <button
                onClick={() => pickFolder(setRightRoot)}
                className="px-4 py-2.5 bg-surface-container-high text-on-surface rounded-lg text-sm font-semibold hover:bg-surface-container-highest transition-colors"
              >
                Browse
              </button>
            </div>
          </div>

          {/* Modes row */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                Compare Mode
              </label>
              <select
                value={compareMode}
                onChange={(e) => setCompareMode(e.target.value as CompareMode)}
                className="w-full bg-surface-container-low border-none rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-tertiary/20 outline-none"
              >
                <option value="quick">Quick</option>
                <option value="smart">Smart</option>
                <option value="deep">Deep</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                Sync Mode
              </label>
              <select
                value={syncMode}
                onChange={(e) => setSyncMode(e.target.value as SyncMode)}
                className="w-full bg-surface-container-low border-none rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-tertiary/20 outline-none"
              >
                <option value="verify_only">Verify Only</option>
                <option value="one_way_backup">One-way Backup</option>
                <option value="two_way_sync">Two-way Sync</option>
              </select>
            </div>
          </div>

          {/* Archive toggle */}
          <div className="flex items-center justify-between p-3 rounded-lg bg-surface-container-low">
            <div>
              <div className="text-sm font-semibold">Archive before overwrite</div>
              <div className="text-[11px] text-on-surface-variant">Keep a copy of modified files</div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                className="sr-only peer"
                checked={archiveReplaced}
                onChange={(e) => setArchiveReplaced(e.target.checked)}
              />
              <div className="w-10 h-5 bg-surface-container-highest rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-tertiary" />
            </label>
          </div>

          {error && (
            <div className="flex items-center gap-2 px-4 py-3 bg-error-container/20 rounded-lg text-sm text-error">
              <Icon name="error" size={16} />
              {error}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-outline-variant/10 flex items-center justify-end gap-3">
          <button
            onClick={onClose}
            className="px-5 py-2.5 text-sm font-semibold text-on-surface-variant hover:text-on-surface transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-6 py-2.5 bg-gradient-to-r from-primary to-primary-dim text-on-primary rounded-xl text-sm font-bold shadow-sm hover:translate-y-[-1px] active:translate-y-0 transition-all disabled:opacity-60"
          >
            {saving ? 'Saving…' : pair ? 'Save Changes' : 'Create Pair'}
          </button>
        </div>
      </div>
    </div>
  )
}
