import React from 'react'
import Icon from '../ui/Icon'

interface TopBarProps {
  searchPlaceholder?: string
  onRunSync?: () => void
  activeMode?: string
  onModeChange?: (mode: string) => void
}

const modes = ['Verification Mode', 'Deep Scan', 'Metadata Only']

export default function TopBar({
  searchPlaceholder = 'Search files...',
  onRunSync,
  activeMode,
  onModeChange,
}: TopBarProps): React.JSX.Element {
  return (
    <header className="flex items-center justify-between w-full px-6 sticky top-0 z-40 bg-white/80 backdrop-blur-xl h-16 border-b border-slate-200/50 flex-shrink-0">
      <div className="flex items-center gap-8">
        {/* Search */}
        <div className="relative w-60">
          <Icon
            name="search"
            className="absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant"
            size={16}
          />
          <input
            type="text"
            placeholder={searchPlaceholder}
            className="w-full pl-9 pr-4 py-2 bg-surface-container-high border-none rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-tertiary/40 placeholder:text-on-surface-variant/60"
          />
        </div>
        {/* Mode tabs */}
        <nav className="hidden md:flex items-center gap-1">
          {modes.map((mode) => {
            const isActive = activeMode === mode
            return (
              <button
                key={mode}
                onClick={() => onModeChange?.(mode)}
                className={`px-3 py-1.5 rounded-md text-sm font-semibold transition-all font-headline ${
                  isActive
                    ? 'text-tertiary bg-tertiary/8'
                    : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100/60'
                }`}
              >
                {mode}
              </button>
            )
          })}
        </nav>
      </div>

      <div className="flex items-center gap-2">
        <button className="p-2 text-on-surface-variant hover:bg-slate-100 rounded-lg transition-all">
          <Icon name="notifications" size={20} />
        </button>
        <button className="p-2 text-on-surface-variant hover:bg-slate-100 rounded-lg transition-all">
          <Icon name="help_outline" size={20} />
        </button>
        {onRunSync && (
          <button
            onClick={onRunSync}
            className="ml-2 px-5 py-2 bg-primary hover:bg-primary-dim text-on-primary rounded-lg text-sm font-semibold transition-all shadow-sm active:scale-95"
          >
            Run Sync
          </button>
        )}
      </div>
    </header>
  )
}
