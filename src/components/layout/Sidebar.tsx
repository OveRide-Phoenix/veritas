import React from 'react'
import Icon from '../ui/Icon'

export type Page =
  | 'dashboard'
  | 'pairs'
  | 'compare'
  | 'history'
  | 'sync-preview'
  | 'baselines'
  | 'settings'

interface SidebarProps {
  active: Page
  onNavigate: (page: Page) => void
  onNewComparison: () => void
}

const navItems: { page: Page; icon: string; label: string }[] = [
  { page: 'dashboard', icon: 'dashboard', label: 'Dashboard' },
  { page: 'pairs', icon: 'folder_shared', label: 'Folder Pairs' },
  { page: 'compare', icon: 'compare_arrows', label: 'Compare' },
  { page: 'history', icon: 'history', label: 'History' },
  { page: 'sync-preview', icon: 'sync_saved_locally', label: 'Sync Preview' },
  { page: 'baselines', icon: 'verified_user', label: 'Baselines' },
  { page: 'settings', icon: 'settings', label: 'Settings' },
]

export default function Sidebar({ active, onNavigate, onNewComparison }: SidebarProps): React.JSX.Element {
  return (
    <aside className="flex flex-col h-full bg-slate-50 w-64 border-r border-slate-200/50 flex-shrink-0">
      {/* Traffic light drag region */}
      <div className="h-10 flex-shrink-0" style={{ WebkitAppRegion: 'drag' } as React.CSSProperties} />

      <div className="flex flex-col flex-1 p-4 gap-2 overflow-hidden">
      {/* Logo */}
      <div className="flex items-center gap-3 px-2 mb-6">
        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary to-primary-dim flex items-center justify-center text-on-primary shadow-sm">
          <Icon name="architecture" size={18} />
        </div>
        <div>
          <div className="text-base font-bold text-slate-800 tracking-tight font-headline">Veritas</div>
          <div className="text-[10px] uppercase tracking-widest text-on-surface-variant font-semibold opacity-70">
            File Architect
          </div>
        </div>
      </div>

      {/* Nav items */}
      <nav className="flex-1 space-y-0.5">
        {navItems.map(({ page, icon, label }) => {
          const isActive = active === page
          return (
            <button
              key={page}
              onClick={() => onNavigate(page)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium tracking-tight transition-all duration-150 text-left ${
                isActive
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700 hover:bg-slate-200/50'
              }`}
            >
              <Icon name={icon} filled={isActive} className={isActive ? 'text-tertiary' : ''} />
              <span>{label}</span>
            </button>
          )
        })}
      </nav>

      {/* New Comparison button */}
      <div className="pt-4 border-t border-slate-200/60">
        <button
          onClick={onNewComparison}
          className="w-full bg-primary hover:bg-primary-dim text-on-primary py-2.5 px-4 rounded-xl flex items-center justify-center gap-2 transition-all active:scale-95 text-sm font-semibold shadow-sm"
        >
          <Icon name="add" size={16} />
          <span>New Comparison</span>
        </button>
      </div>
      </div>
    </aside>
  )
}
