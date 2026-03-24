import React, { useState, useCallback } from 'react'
import type { CompareMode, SyncPreviewAction } from '../electron/main/types'
import Sidebar, { type Page } from './components/layout/Sidebar'
import TopBar from './components/layout/TopBar'
import DashboardPage from './pages/DashboardPage'
import PairsPage from './pages/PairsPage'
import ComparePage from './pages/ComparePage'
import HistoryPage from './pages/HistoryPage'
import SyncPreviewPage from './pages/SyncPreviewPage'
import SyncProgressPage from './pages/SyncProgressPage'
import BaselinesPage from './pages/BaselinesPage'
import SettingsPage from './pages/SettingsPage'
import ScanProgressPage from './pages/ScanProgressPage'

// Overlay state — full-screen operations shown on top of normal pages
type ScanOverlay = { pairId: string; sessionId: string; mode: CompareMode }
type SyncOverlay = { sessionId: string; actions: SyncPreviewAction[] }

// Extra context needed for specific pages
type PageContext = {
  compareSessionId: string | null
  syncPreviewSessionId: string | null
  historyPairId: string | undefined
}

export default function App(): React.JSX.Element {
  const [page, setPage] = useState<Page>('dashboard')
  const [ctx, setCtx] = useState<PageContext>({
    compareSessionId: null,
    syncPreviewSessionId: null,
    historyPairId: undefined,
  })
  const [scanOverlay, setScanOverlay] = useState<ScanOverlay | null>(null)
  const [syncOverlay, setSyncOverlay] = useState<SyncOverlay | null>(null)
  const [compareMode, setCompareMode] = useState('Verification Mode')

  // ── Navigation helpers ─────────────────────────────────────────────────────

  const goToCompare = useCallback((sessionId: string) => {
    setCtx((prev) => ({ ...prev, compareSessionId: sessionId }))
    setPage('compare')
    setScanOverlay(null)
    setSyncOverlay(null)
  }, [])

  const goToSyncPreview = useCallback((sessionId: string) => {
    setCtx((prev) => ({ ...prev, syncPreviewSessionId: sessionId }))
    setPage('sync-preview')
  }, [])

  const goToHistory = useCallback((pairId?: string) => {
    setCtx((prev) => ({ ...prev, historyPairId: pairId }))
    setPage('history')
  }, [])

  // ── Scan flow ──────────────────────────────────────────────────────────────

  const handleScanPair = useCallback(async (pairId: string, mode: CompareMode) => {
    try {
      const result = await window.api.scan.start({ pairId, mode })
      const { sessionId } = result as { sessionId: string }
      setScanOverlay({ pairId, sessionId, mode })
    } catch (e) {
      console.error('Scan start failed:', e)
    }
  }, [])

  const handleScanComplete = useCallback((sessionId: string) => {
    goToCompare(sessionId)
  }, [goToCompare])

  const handleScanCancel = useCallback(() => {
    setScanOverlay(null)
  }, [])

  // ── Sync flow ──────────────────────────────────────────────────────────────

  const handleProceedSync = useCallback((sessionId: string, actions: SyncPreviewAction[]) => {
    setSyncOverlay({ sessionId, actions })
  }, [])

  const handleSyncDone = useCallback((_operationId: string) => {
    setSyncOverlay(null)
    goToHistory()
  }, [goToHistory])

  const handleSyncCancel = useCallback(() => {
    setSyncOverlay(null)
  }, [])

  // ── Page rendering ─────────────────────────────────────────────────────────

  const renderPage = (): React.ReactNode => {
    // If sync is in progress, show that full-screen on top of sync-preview
    if (syncOverlay && page === 'sync-preview') {
      return (
        <SyncProgressPage
          sessionId={syncOverlay.sessionId}
          actions={syncOverlay.actions}
          onDone={handleSyncDone}
          onCancel={handleSyncCancel}
        />
      )
    }

    switch (page) {
      case 'dashboard':
        return (
          <DashboardPage
            onNavigatePairs={() => setPage('pairs')}
            onScanPair={handleScanPair}
            onViewCompare={goToCompare}
            onViewHistory={goToHistory}
          />
        )
      case 'pairs':
        return <PairsPage onScanPair={handleScanPair} />
      case 'compare':
        return (
          <ComparePage
            sessionId={ctx.compareSessionId}
            onSyncPreview={goToSyncPreview}
            onNewScan={() => setPage('dashboard')}
          />
        )
      case 'history':
        return (
          <HistoryPage
            initialPairId={ctx.historyPairId}
            onViewCompare={goToCompare}
            onSyncPreview={goToSyncPreview}
          />
        )
      case 'sync-preview':
        if (!ctx.syncPreviewSessionId) {
          return (
            <div className="flex-1 flex items-center justify-center text-on-surface-variant text-sm">
              No sync session selected. Run a comparison first.
            </div>
          )
        }
        return (
          <SyncPreviewPage
            sessionId={ctx.syncPreviewSessionId}
            onProceed={handleProceedSync}
            onCancel={() => setPage('compare')}
          />
        )
      case 'baselines':
        return <BaselinesPage />
      case 'settings':
        return <SettingsPage />
      default:
        return null
    }
  }

  const searchPlaceholders: Partial<Record<Page, string>> = {
    compare: 'Filter by path…',
    history: 'Search history…',
    'sync-preview': 'Search preview files…',
    baselines: 'Search baselines…',
    settings: 'Search preferences…',
  }

  return (
    <div className="flex h-screen overflow-hidden bg-surface text-on-surface">
      {/* Sidebar */}
      <Sidebar
        active={page}
        onNavigate={(p) => {
          setPage(p)
          setSyncOverlay(null)
        }}
        onNewComparison={() => { setPage('pairs'); setSyncOverlay(null) }}
      />

      {/* Main area */}
      <div className="flex-1 flex flex-col overflow-hidden relative">
        <TopBar
          searchPlaceholder={searchPlaceholders[page] ?? 'Search files…'}
          onRunSync={
            ctx.compareSessionId && page === 'compare'
              ? () => goToSyncPreview(ctx.compareSessionId!)
              : undefined
          }
          activeMode={compareMode}
          onModeChange={setCompareMode}
        />

        {/* Page content */}
        <div className="flex-1 flex flex-col overflow-hidden relative">
          {renderPage()}

          {/* Scan progress overlay — sits on top of everything */}
          {scanOverlay && (
            <ScanProgressPage
              pairId={scanOverlay.pairId}
              sessionId={scanOverlay.sessionId}
              mode={scanOverlay.mode}
              onComplete={handleScanComplete}
              onCancel={handleScanCancel}
            />
          )}
        </div>
      </div>
    </div>
  )
}
