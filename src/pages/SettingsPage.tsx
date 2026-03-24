import React, { useState } from 'react'
import Icon from '../components/ui/Icon'

type SettingsSection = 'general' | 'comparison' | 'verification' | 'sync-safety' | 'ignore-rules' | 'storage' | 'appearance'

const SECTIONS: { id: SettingsSection; icon: string; label: string }[] = [
  { id: 'general', icon: 'tune', label: 'General' },
  { id: 'comparison', icon: 'compare', label: 'Comparison' },
  { id: 'verification', icon: 'verified', label: 'Verification' },
  { id: 'sync-safety', icon: 'security', label: 'Sync Safety' },
  { id: 'ignore-rules', icon: 'filter_list_off', label: 'Ignore Rules' },
  { id: 'storage', icon: 'database', label: 'Storage' },
  { id: 'appearance', icon: 'palette', label: 'Appearance' },
]

export default function SettingsPage(): React.JSX.Element {
  const [section, setSection] = useState<SettingsSection>('comparison')
  const [dataPath, setDataPath] = useState<string | null>(null)

  React.useEffect(() => {
    window.api.app.getDataPath().then((p) => setDataPath(p as string)).catch(() => {})
  }, [])

  return (
    <div className="flex flex-1 overflow-hidden">
      {/* Settings sub-sidebar */}
      <aside className="w-56 bg-surface-container-low border-r border-outline-variant/10 p-4 overflow-y-auto flex-shrink-0">
        <h2 className="px-4 py-2 text-on-surface-variant text-[11px] font-bold uppercase tracking-widest mb-4">
          Settings
        </h2>
        <nav className="space-y-1">
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              onClick={() => setSection(s.id)}
              className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium rounded-xl transition-all ${
                section === s.id
                  ? 'bg-surface-container-lowest text-tertiary shadow-sm ring-1 ring-black/5'
                  : 'text-on-surface hover:bg-surface-container-high'
              }`}
            >
              <Icon
                name={s.icon}
                size={18}
                className={section === s.id ? 'text-tertiary' : 'text-on-surface-variant'}
                filled={section === s.id}
              />
              {s.label}
            </button>
          ))}
        </nav>
      </aside>

      {/* Content */}
      <section className="flex-1 overflow-y-auto bg-surface p-10">
        <div className="max-w-4xl mx-auto space-y-12">
          {section === 'comparison' && <ComparisonSettings />}
          {section === 'sync-safety' && <SyncSafetySettings />}
          {section === 'ignore-rules' && <IgnoreRulesSettings />}
          {section === 'appearance' && <AppearanceSettings />}
          {section === 'storage' && <StorageSettings dataPath={dataPath} />}
          {(section === 'general' || section === 'verification') && (
            <PlaceholderSettings title={SECTIONS.find((s) => s.id === section)!.label} />
          )}
        </div>
      </section>
    </div>
  )
}

function ComparisonSettings(): React.JSX.Element {
  const [launchAtStartup, setLaunchAtStartup] = useState(false)
  const [hashAlgorithm, setHashAlgorithm] = useState('SHA-256')
  const [tolerance, setTolerance] = useState(2)

  return (
    <>
      <div className="space-y-2">
        <h1 className="text-3xl font-extrabold tracking-tight text-on-surface">
          Comparison Preferences
        </h1>
        <p className="text-on-surface-variant text-lg">
          Control how Veritas analyzes and bridges differences across your file architecture.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Comparison engine */}
        <div className="p-6 rounded-xl bg-surface-container-lowest border border-outline-variant/10 shadow-sm space-y-6">
          <h3 className="font-bold flex items-center gap-2 text-on-surface">
            <Icon name="memory" size={18} className="text-tertiary" />
            Comparison Engine
          </h3>
          <div className="space-y-4">
            <ToggleRow
              label="Launch at startup"
              description="Initialize engine on boot"
              checked={launchAtStartup}
              onChange={setLaunchAtStartup}
            />
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                Hash Algorithm
              </label>
              <div className="relative">
                <select
                  value={hashAlgorithm}
                  onChange={(e) => setHashAlgorithm(e.target.value)}
                  className="w-full bg-surface-container-low border-none rounded-lg py-2.5 pl-4 pr-10 text-sm appearance-none focus:ring-2 focus:ring-tertiary/20 outline-none"
                >
                  <option>SHA-256 (Secure)</option>
                  <option>SHA-512 (Ultra)</option>
                  <option>MD5 (Compatibility)</option>
                </select>
                <Icon name="expand_more" size={18} className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-on-surface-variant" />
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                Timestamp Tolerance
              </label>
              <div className="flex items-center gap-4">
                <input
                  type="range"
                  min="0"
                  max="10"
                  step="1"
                  value={tolerance}
                  onChange={(e) => setTolerance(Number(e.target.value))}
                  className="flex-1 accent-tertiary"
                />
                <span className="text-xs font-mono bg-surface-container-high px-2 py-1 rounded w-10 text-center">
                  {tolerance}s
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Sync integrity */}
        <SyncIntegrityPanel />
      </div>

      <SaveBar />
    </>
  )
}

function SyncIntegrityPanel(): React.JSX.Element {
  const [confirmSync, setConfirmSync] = useState(true)
  const [archiveBeforeOverwrite, setArchiveBeforeOverwrite] = useState(false)

  return (
    <div className="p-6 rounded-xl bg-surface-container-lowest border border-outline-variant/10 shadow-sm space-y-6">
      <h3 className="font-bold flex items-center gap-2 text-on-surface">
        <Icon name="encrypted" size={18} className="text-tertiary" />
        Sync Integrity
      </h3>
      <div className="space-y-4">
        <ToggleRow
          label="Confirm before sync"
          description="Require manual approval"
          checked={confirmSync}
          onChange={setConfirmSync}
        />
        <ToggleRow
          label="Archive before overwrite"
          description="Keep a copy of modified files"
          checked={archiveBeforeOverwrite}
          onChange={setArchiveBeforeOverwrite}
        />
        <div className="p-4 rounded-lg bg-tertiary/5 border border-tertiary/10">
          <div className="flex items-start gap-3">
            <Icon name="info" size={18} className="text-tertiary flex-shrink-0 mt-0.5" />
            <p className="text-[11px] text-tertiary-dim leading-relaxed">
              Safety protocols are currently set to "High Precision." Changing these may affect
              metadata persistence.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

function SyncSafetySettings(): React.JSX.Element {
  return (
    <>
      <div className="space-y-2">
        <h1 className="text-3xl font-extrabold tracking-tight text-on-surface">Sync Safety</h1>
        <p className="text-on-surface-variant text-lg">
          Configure safeguards to prevent accidental data loss during sync operations.
        </p>
      </div>
      <SyncIntegrityPanel />
      <SaveBar />
    </>
  )
}

function IgnoreRulesSettings(): React.JSX.Element {
  const [patterns, setPatterns] = useState(['node_modules/', '.git/', '*.log', '.DS_Store', 'Thumbs.db', '*.tmp'])
  const [newPattern, setNewPattern] = useState('')

  const addPattern = (): void => {
    const trimmed = newPattern.trim()
    if (trimmed && !patterns.includes(trimmed)) {
      setPatterns((prev) => [...prev, trimmed])
      setNewPattern('')
    }
  }

  return (
    <>
      <div className="space-y-2">
        <h1 className="text-3xl font-extrabold tracking-tight text-on-surface">Ignore Rules</h1>
        <p className="text-on-surface-variant text-lg">
          Files and directories matching these patterns will be excluded from all scans.
        </p>
      </div>

      <div className="md:col-span-2 p-6 rounded-xl bg-surface-container-lowest border border-outline-variant/10 shadow-sm space-y-6">
        <div className="flex items-center justify-between">
          <h3 className="font-bold flex items-center gap-2 text-on-surface">
            <Icon name="block" size={18} className="text-tertiary" />
            Custom Ignore Patterns
          </h3>
        </div>
        <div className="space-y-3">
          <div className="flex gap-2">
            <input
              type="text"
              value={newPattern}
              onChange={(e) => setNewPattern(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addPattern()}
              placeholder="e.g. node_modules/, *.tmp, .DS_Store"
              className="flex-1 bg-surface-container-low border-none rounded-lg px-4 py-2 text-sm focus:ring-2 focus:ring-tertiary/20 outline-none"
            />
            <button
              onClick={addPattern}
              className="px-4 py-2 bg-surface-container-high text-on-surface font-semibold rounded-lg text-sm hover:bg-surface-container-highest transition-colors"
            >
              Add
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {patterns.map((p) => (
              <span
                key={p}
                className="inline-flex items-center gap-2 px-3 py-1.5 bg-surface-container-low text-on-surface text-xs font-medium rounded-full border border-outline-variant/10"
              >
                {p}
                <button
                  onClick={() => setPatterns((prev) => prev.filter((x) => x !== p))}
                  className="text-on-surface-variant hover:text-error transition-colors"
                >
                  <Icon name="close" size={12} />
                </button>
              </span>
            ))}
          </div>
        </div>
      </div>
      <SaveBar />
    </>
  )
}

function AppearanceSettings(): React.JSX.Element {
  const [theme, setTheme] = useState<'light' | 'dark' | 'system'>('light')
  const [density, setDensity] = useState<'comfortable' | 'compact'>('comfortable')

  return (
    <>
      <div className="space-y-2">
        <h1 className="text-3xl font-extrabold tracking-tight text-on-surface">Appearance</h1>
        <p className="text-on-surface-variant text-lg">Customize the look and feel of Veritas.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-8 rounded-2xl bg-gradient-to-br from-surface-container-low to-surface-container-high border border-outline-variant/5 shadow-inner">
        <div className="space-y-4">
          <label className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
            Theme Mode
          </label>
          <div className="grid grid-cols-3 gap-3">
            {(['light', 'dark', 'system'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTheme(t)}
                className={`flex flex-col items-center gap-2 p-3 rounded-xl shadow-sm transition-all ${
                  t === 'dark' ? 'bg-slate-900 border border-slate-700/50' : 'bg-white border border-outline-variant/10'
                } ${theme === t ? 'ring-2 ring-tertiary/60' : ''}`}
              >
                <div
                  className={`w-full aspect-video rounded-md border border-outline-variant/10 ${
                    t === 'light' ? 'bg-surface' : t === 'dark' ? 'bg-slate-950 border-slate-800' : 'bg-gradient-to-r from-surface to-slate-900'
                  }`}
                />
                <span className={`text-[10px] font-bold capitalize ${t === 'dark' ? 'text-slate-400' : ''}`}>
                  {t}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          <label className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
            Interface Density
          </label>
          <div className="space-y-3">
            {(['comfortable', 'compact'] as const).map((d) => (
              <button
                key={d}
                onClick={() => setDensity(d)}
                className={`w-full flex items-center justify-between p-4 rounded-xl border transition-all text-left ${
                  density === d ? 'bg-white border-tertiary/40' : 'bg-white/50 border-transparent hover:border-outline-variant/20'
                }`}
              >
                <div>
                  <div className="text-sm font-bold capitalize">{d}</div>
                  <div className="text-[10px] text-on-surface-variant">
                    {d === 'comfortable' ? 'Maximum breathing room (Editorial focus)' : 'High data density for complex audits'}
                  </div>
                </div>
                <Icon
                  name={density === d ? 'radio_button_checked' : 'radio_button_unchecked'}
                  size={18}
                  className={density === d ? 'text-tertiary' : 'text-on-surface-variant/40'}
                />
              </button>
            ))}
          </div>
        </div>
      </div>

      <SaveBar />
    </>
  )
}

function StorageSettings({ dataPath }: { dataPath: string | null }): React.JSX.Element {
  return (
    <>
      <div className="space-y-2">
        <h1 className="text-3xl font-extrabold tracking-tight text-on-surface">Storage</h1>
        <p className="text-on-surface-variant text-lg">
          Information about where Veritas stores its data.
        </p>
      </div>
      <div className="p-6 rounded-xl bg-surface-container-lowest border border-outline-variant/10 shadow-sm space-y-4">
        <h3 className="font-bold flex items-center gap-2">
          <Icon name="folder_open" size={18} className="text-tertiary" />
          Database Location
        </h3>
        <div className="bg-surface-container-low rounded-lg px-4 py-3 font-mono text-sm text-on-surface break-all">
          {dataPath ? `${dataPath}/veritas.db` : 'Loading…'}
        </div>
        <p className="text-xs text-on-surface-variant">
          Veritas stores all scan history, comparisons, and baselines in this local SQLite database.
          No data leaves your device.
        </p>
      </div>
    </>
  )
}

function PlaceholderSettings({ title }: { title: string }): React.JSX.Element {
  return (
    <div className="flex items-center justify-center py-16 text-on-surface-variant">
      <div className="text-center">
        <Icon name="construction" size={40} className="mx-auto mb-4 opacity-30" />
        <h2 className="font-headline text-xl font-bold mb-2">{title} Settings</h2>
        <p className="text-sm">Coming soon.</p>
      </div>
    </div>
  )
}

function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string
  description: string
  checked: boolean
  onChange: (v: boolean) => void
}): React.JSX.Element {
  return (
    <div className="flex items-center justify-between p-3 rounded-lg bg-surface-container-low">
      <div className="space-y-0.5">
        <div className="text-sm font-semibold">{label}</div>
        <div className="text-[11px] text-on-surface-variant">{description}</div>
      </div>
      <label className="relative inline-flex items-center cursor-pointer">
        <input
          type="checkbox"
          className="sr-only peer"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
        />
        <div className="w-10 h-5 bg-surface-container-highest rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-tertiary" />
      </label>
    </div>
  )
}

function SaveBar(): React.JSX.Element {
  return (
    <div className="flex items-center justify-end gap-3 pt-6 border-t border-outline-variant/10">
      <button className="px-6 py-2.5 text-sm font-bold text-on-surface-variant hover:text-on-surface transition-colors">
        Discard changes
      </button>
      <button className="px-8 py-2.5 bg-gradient-to-r from-primary to-primary-dim text-on-primary rounded-xl text-sm font-bold shadow-lg shadow-primary/20 hover:translate-y-[-1px] active:translate-y-[1px] transition-all">
        Save Changes
      </button>
    </div>
  )
}
