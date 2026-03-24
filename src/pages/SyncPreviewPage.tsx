import React, { useEffect, useState } from 'react'
import type { SyncPreviewAction, FolderPair, ScanSessionRow } from '../../electron/main/types'
import Icon from '../components/ui/Icon'
import { formatBytes } from '../lib/format'

interface SyncPreviewPageProps {
  sessionId: string
  onProceed: (sessionId: string, actions: SyncPreviewAction[]) => void
  onCancel: () => void
}

type UserDecision = 'keep_left' | 'keep_right' | 'skip'

export default function SyncPreviewPage({
  sessionId,
  onProceed,
  onCancel,
}: SyncPreviewPageProps): React.JSX.Element {
  const [actions, setActions] = useState<SyncPreviewAction[]>([])
  const [userDecisions, setUserDecisions] = useState<Record<string, UserDecision>>({})
  const [session, setSession] = useState<ScanSessionRow | null>(null)
  const [pair, setPair] = useState<FolderPair | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const load = async (): Promise<void> => {
      try {
        const [previewData, sessionData] = await Promise.all([
          window.api.sync.preview({ sessionId }),
          window.api.compare.getSession(sessionId),
        ])
        const { actions: acts } = previewData as { actions: SyncPreviewAction[] }
        setActions(acts ?? [])
        const { session: sess } = (sessionData as { session: ScanSessionRow } | null) ?? {}
        if (sess) setSession(sess)
        if (sess) {
          const pairData = await window.api.pairs.get(sess.pair_id)
          setPair(pairData as FolderPair)
        }
      } catch (e) {
        console.error(e)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [sessionId])

  const conflicts = actions.filter((a) => a.action === 'conflict')
  const copyLTR = actions.filter((a) => a.action === 'copy_left_to_right')
  const copyRTL = actions.filter((a) => a.action === 'copy_right_to_left')
  const toArchive = actions.filter((a) => a.action === 'manual_review')
  const skipped = actions.filter((a) => a.action === 'no_action')

  const totalSize = [...copyLTR, ...copyRTL].reduce((acc, a) => {
    return acc + (a.left_size ?? 0) + (a.right_size ?? 0)
  }, 0)

  const unresolvedConflicts = conflicts.filter((c) => !userDecisions[c.relative_path])

  const handleProceed = (): void => {
    const finalActions = actions.map((a) => {
      if (a.action === 'conflict') {
        const dec = userDecisions[a.relative_path]
        return {
          ...a,
          userDecision: dec ?? 'skip',
        }
      }
      return a
    })
    onProceed(sessionId, finalActions)
  }

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="flex items-center gap-3 text-on-surface-variant">
          <Icon name="autorenew" size={24} className="animate-spin" />
          <span>Building sync preview…</span>
        </div>
      </div>
    )
  }

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="flex-1 overflow-y-auto p-8 space-y-8 pb-28">
        {/* Summary bento */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Pair identity */}
          <div className="md:col-span-1 p-6 bg-surface-container-lowest rounded-xl border border-outline-variant/10 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <Icon name="folder_copy" size={16} className="text-tertiary" />
                <span className="text-xs font-bold text-on-surface-variant uppercase tracking-wider">Pair Identity</span>
              </div>
              <h1 className="text-xl font-extrabold text-on-surface tracking-tight">
                {pair?.name ?? 'Unknown Pair'}
              </h1>
              {pair && (
                <p className="text-xs text-on-surface-variant mt-1 font-mono truncate">
                  {pair.left_root.split('/').pop()} → {pair.right_root.split('/').pop()}
                </p>
              )}
            </div>
            <div className="flex items-center gap-2 mt-4">
              <span className="px-2.5 py-1 bg-secondary-container text-on-secondary-container text-[11px] font-bold rounded-md uppercase">
                {pair?.sync_mode?.replace('_', ' ') ?? 'Sync'}
              </span>
              {pair?.archive_replaced && (
                <span className="px-2.5 py-1 bg-surface-container-high text-on-surface-variant text-[11px] font-bold rounded-md uppercase">
                  Archive On
                </span>
              )}
            </div>
          </div>

          {/* Total actions */}
          <div className="p-6 bg-surface-container-lowest rounded-xl border border-outline-variant/10 shadow-sm flex flex-col items-center justify-center text-center">
            <div className="text-4xl font-extrabold text-on-surface mb-1">
              {actions.length - skipped.length}
            </div>
            <div className="text-xs font-bold text-on-surface-variant uppercase tracking-widest">
              Total Actions Pending
            </div>
            <div className="mt-3 w-full bg-surface-container rounded-full h-1.5 overflow-hidden">
              <div
                className="bg-tertiary h-full rounded-full shadow-[0_0_8px_rgba(55,132,247,0.4)]"
                style={{ width: `${actions.length > 0 ? ((actions.length - skipped.length) / actions.length) * 100 : 0}%` }}
              />
            </div>
          </div>

          {/* Conflicts */}
          <div className={`p-6 rounded-xl border shadow-sm flex flex-col items-center justify-center text-center ${
            conflicts.length > 0
              ? 'bg-error-container/20 border-error-container/30'
              : 'bg-surface-container-lowest border-outline-variant/10'
          }`}>
            {conflicts.length > 0 ? (
              <>
                <div className="w-12 h-12 rounded-full bg-error-container flex items-center justify-center mb-3">
                  <Icon name="warning" size={24} className="text-on-error-container" filled />
                </div>
                <div className="text-2xl font-extrabold text-on-error-container mb-1">
                  {conflicts.length} Conflict{conflicts.length !== 1 ? 's' : ''}
                </div>
                <div className="text-xs font-bold text-on-error-container uppercase tracking-widest">
                  Action Required
                </div>
              </>
            ) : (
              <>
                <div className="w-12 h-12 rounded-full bg-secondary-container flex items-center justify-center mb-3">
                  <Icon name="check_circle" size={24} className="text-on-secondary-container" filled />
                </div>
                <div className="text-2xl font-extrabold text-on-surface mb-1">No Conflicts</div>
                <div className="text-xs font-bold text-on-surface-variant uppercase tracking-widest">
                  Ready to Sync
                </div>
              </>
            )}
          </div>
        </section>

        {/* Conflicts section */}
        {conflicts.length > 0 && (
          <ActionGroup
            icon="report"
            iconClass="text-error"
            title="Conflicts requiring manual review"
            badge={`${conflicts.length} Conflicts`}
            badgeClass="text-error"
            borderClass="border-2 border-error-container/30"
            headerClass="bg-error-container/10"
          >
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-highest">
                <tr>
                  <th className="px-6 py-3 text-xs font-bold text-on-surface-variant uppercase tracking-wider">Relative Path</th>
                  <th className="px-6 py-3 text-xs font-bold text-on-surface-variant uppercase tracking-wider">Status</th>
                  <th className="px-6 py-3 text-xs font-bold text-on-surface-variant uppercase tracking-wider">Size</th>
                  <th className="px-6 py-3 text-xs font-bold text-on-surface-variant uppercase tracking-wider text-right">Resolution</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-container">
                {conflicts.map((action) => {
                  const dec = userDecisions[action.relative_path]
                  return (
                    <tr key={action.relative_path} className="hover:bg-surface-container-low transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <Icon name="description" size={16} className="text-on-surface-variant" />
                          <span className="text-sm font-semibold font-mono">{action.relative_path}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-xs font-medium text-error italic">
                        {action.status.replace(/_/g, ' ')}
                      </td>
                      <td className="px-6 py-4 text-xs text-on-surface-variant">
                        {formatBytes(action.left_size ?? action.right_size)}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="inline-flex rounded-lg overflow-hidden border border-outline-variant/30">
                          {(['keep_left', 'keep_right', 'skip'] as UserDecision[]).map((d) => (
                            <button
                              key={d}
                              onClick={() =>
                                setUserDecisions((prev) => ({ ...prev, [action.relative_path]: d }))
                              }
                              className={`px-3 py-1.5 text-[10px] font-bold border-r last:border-r-0 border-outline-variant/30 transition-colors ${
                                dec === d
                                  ? 'bg-tertiary text-on-tertiary'
                                  : 'bg-white hover:bg-surface-container-high'
                              }`}
                            >
                              {d.replace('_', ' ').toUpperCase()}
                            </button>
                          ))}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </ActionGroup>
        )}

        {/* Copy left to right */}
        {copyLTR.length > 0 && (
          <ActionGroup
            icon="trending_flat"
            iconClass="text-tertiary"
            title="Files to copy: Left → Right"
            badge={`${copyLTR.length} Files`}
            badgeClass="text-on-tertiary"
            badgeBg="bg-tertiary-container"
          >
            <FileTable actions={copyLTR} actionIcon="upload" />
          </ActionGroup>
        )}

        {/* Copy right to left */}
        {copyRTL.length > 0 && (
          <ActionGroup
            icon="trending_flat"
            iconClass="text-tertiary rotate-180"
            title="Files to copy: Right → Left"
            badge={`${copyRTL.length} Files`}
            badgeClass="text-on-tertiary"
            badgeBg="bg-tertiary-container"
          >
            <FileTable actions={copyRTL} actionIcon="download" />
          </ActionGroup>
        )}

        {/* Archive */}
        {toArchive.length > 0 && (
          <ActionGroup
            icon="archive"
            iconClass="text-secondary"
            title="Files flagged for manual review"
            badge={`${toArchive.length} Files`}
            badgeClass="text-on-secondary-container"
            badgeBg="bg-secondary-container"
          >
            <FileTable actions={toArchive} actionIcon="inventory_2" />
          </ActionGroup>
        )}
      </div>

      {/* Sticky footer action bar */}
      <footer className="h-20 bg-white/95 backdrop-blur-md border-t border-outline-variant/20 px-8 flex items-center justify-between shadow-[0_-4px_20px_rgba(0,0,0,0.03)] sticky bottom-0 z-40 flex-shrink-0">
        <div className="flex items-center gap-4">
          <button
            onClick={onCancel}
            className="px-6 py-2.5 text-sm font-bold text-on-surface-variant hover:bg-surface-container-high rounded-xl transition-colors"
          >
            Cancel
          </button>
        </div>
        <div className="flex items-center gap-6">
          <div className="flex flex-col items-end">
            <span className="text-[10px] font-bold text-on-surface-variant uppercase tracking-tighter">
              Total Transfer
            </span>
            <span className="text-sm font-black text-on-surface">{formatBytes(totalSize)}</span>
          </div>
          {unresolvedConflicts.length > 0 ? (
            <div className="px-6 py-3 bg-error-container/20 text-on-error-container rounded-xl font-semibold text-sm flex items-center gap-2">
              <Icon name="warning" size={16} />
              Resolve {unresolvedConflicts.length} conflict{unresolvedConflicts.length !== 1 ? 's' : ''} first
            </div>
          ) : (
            <button
              onClick={handleProceed}
              className="px-10 py-3 bg-gradient-to-r from-primary to-primary-dim text-on-primary rounded-xl font-bold flex items-center gap-3 shadow-lg shadow-primary/20 hover:scale-[1.02] active:scale-[0.98] transition-all text-sm"
            >
              Proceed with Sync
              <Icon name="chevron_right" size={18} />
            </button>
          )}
        </div>
      </footer>
    </div>
  )
}

function ActionGroup({
  icon,
  iconClass,
  title,
  badge,
  badgeClass,
  badgeBg,
  borderClass,
  headerClass,
  children,
}: {
  icon: string
  iconClass: string
  title: string
  badge: string
  badgeClass: string
  badgeBg?: string
  borderClass?: string
  headerClass?: string
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <div className={`rounded-xl overflow-hidden bg-surface-container-lowest ${borderClass ?? 'border border-outline-variant/20'} shadow-sm`}>
      <div className={`px-6 py-4 flex items-center justify-between ${headerClass ?? 'border-b border-surface-container'}`}>
        <div className="flex items-center gap-3">
          <Icon name={icon} size={20} className={iconClass} />
          <h2 className="font-headline font-bold text-on-surface">{title}</h2>
        </div>
        <span className={`px-2 py-0.5 ${badgeBg ?? 'bg-surface-container-high'} ${badgeClass} text-[10px] font-black rounded uppercase`}>
          {badge}
        </span>
      </div>
      {children}
    </div>
  )
}

function FileTable({
  actions,
  actionIcon,
}: {
  actions: SyncPreviewAction[]
  actionIcon: string
}): React.JSX.Element {
  const visible = actions.slice(0, 50)
  return (
    <table className="w-full text-left">
      <thead className="bg-surface-container-low">
        <tr>
          <th className="px-6 py-3 text-[10px] font-bold text-on-surface-variant uppercase tracking-widest">Relative Path</th>
          <th className="px-6 py-3 text-[10px] font-bold text-on-surface-variant uppercase tracking-widest">Reason</th>
          <th className="px-6 py-3 text-[10px] font-bold text-on-surface-variant uppercase tracking-widest">Size</th>
          <th className="px-6 py-3 text-[10px] font-bold text-on-surface-variant uppercase tracking-widest text-right">Action</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-surface-container">
        {visible.map((action) => (
          <tr key={action.relative_path} className="hover:bg-surface-container-low/50">
            <td className="px-6 py-3 text-sm text-on-surface font-medium font-mono">{action.relative_path}</td>
            <td className="px-6 py-3 text-xs text-on-surface-variant">{action.status.replace(/_/g, ' ')}</td>
            <td className="px-6 py-3 text-xs text-on-surface-variant">
              {formatBytes(action.left_size ?? action.right_size)}
            </td>
            <td className="px-6 py-3 text-right">
              <Icon name={actionIcon} size={18} className="text-tertiary" />
            </td>
          </tr>
        ))}
        {actions.length > 50 && (
          <tr>
            <td colSpan={4} className="px-6 py-3 text-xs text-on-surface-variant italic text-center">
              …and {actions.length - 50} more files
            </td>
          </tr>
        )}
      </tbody>
    </table>
  )
}
