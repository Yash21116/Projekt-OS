import { useState, useEffect, useRef } from 'react'
import type { Project } from '../types'
import { SourceBadge, CategoryBadge } from '../components/Badge'
import { timeAgo } from '../utils'
import { Plus, Folder, Pause, X, AlertTriangle, Moon, Sun, ExternalLink, RefreshCw, FolderOpen, Star } from 'lucide-react'
import {
  getSettings,
  saveSettings,
  openDirectoryDialog,
  discoverProjects,
  deleteProject,
  updateProject,
  isElectron,
  type AppSettings,
} from '../lib/ipc.ts'

interface Props {
  projects: Project[]
  onAdd: () => void
  onProjectsChange?: (projects: Project[]) => void
}

export function Settings({ projects, onAdd, onProjectsChange }: Props) {
  const [settings, setSettings] = useState<AppSettings>({ watchDirs: [], theme: 'dark' })
  const [scanning, setScanning] = useState(false)
  const [scanResult, setScanResult] = useState<string | null>(null)
  // Fallback text input when openDirectoryDialog returns null in browser mode
  const [showDirInput, setShowDirInput] = useState(false)
  const [dirInputValue, setDirInputValue] = useState('')
  const dirInputRef = useRef<HTMLInputElement>(null)
  // Track paused projects locally
  const [pausedIds, setPausedIds] = useState<Set<string>>(new Set())

  // Load settings on mount
  useEffect(() => {
    let cancelled = false
    getSettings().then((s) => {
      if (!cancelled) setSettings(s)
    }).catch(console.error)
    return () => { cancelled = true }
  }, [])

  const handleAddWatchDir = async () => {
    const chosen = await openDirectoryDialog()
    if (chosen) {
      if (settings.watchDirs.includes(chosen)) return
      const updated: AppSettings = { ...settings, watchDirs: [...settings.watchDirs, chosen] }
      setSettings(updated)
      await saveSettings(updated)
    } else {
      // In browser/non-Electron mode, show text input fallback
      if (!isElectron()) {
        setShowDirInput(true)
        setDirInputValue('')
        setTimeout(() => dirInputRef.current?.focus(), 50)
      }
    }
  }

  const handleConfirmDirInput = async () => {
    const path = dirInputValue.trim()
    if (!path) return
    if (settings.watchDirs.includes(path)) {
      setShowDirInput(false)
      setDirInputValue('')
      return
    }
    const updated: AppSettings = { ...settings, watchDirs: [...settings.watchDirs, path] }
    setSettings(updated)
    await saveSettings(updated)
    setShowDirInput(false)
    setDirInputValue('')
  }

  const handleRemoveWatchDir = async (dir: string) => {
    const updated: AppSettings = { ...settings, watchDirs: settings.watchDirs.filter((d) => d !== dir) }
    setSettings(updated)
    await saveSettings(updated)
  }

  const handleScanNow = async () => {
    setScanning(true)
    setScanResult(null)
    try {
      const updated = await discoverProjects()
      if (onProjectsChange) onProjectsChange(updated)
      setScanResult(`Found ${updated.length} project${updated.length !== 1 ? 's' : ''}`)
    } catch (err) {
      setScanResult(`Scan failed: ${String(err)}`)
    } finally {
      setScanning(false)
    }
  }

  const handlePauseProject = async (p: Project) => {
    // Optimistic UI update
    setPausedIds((prev) => new Set([...prev, p.id]))
    // Best-effort IPC
    updateProject(p.id, { isActive: false }).catch(() => {})
  }

  const handleRemoveProject = async (p: Project) => {
    // Optimistic UI update
    if (onProjectsChange) {
      onProjectsChange(projects.filter((x) => x.id !== p.id))
    }
    // Best-effort IPC
    deleteProject(p.id).catch(() => {})
  }

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="max-w-4xl mx-auto p-6 space-y-6">
        <h2 className="text-2xl font-bold text-text-primary">Settings</h2>

        {/* Watch Directories */}
        <section>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-md font-semibold text-text-primary">Watch Directories</h3>
            <div className="flex items-center gap-2">
              <button
                onClick={handleScanNow}
                disabled={scanning}
                className="btn-secondary flex items-center gap-1.5 text-xs"
              >
                <RefreshCw size={12} className={scanning ? 'animate-spin' : ''} />
                {scanning ? 'Scanning...' : 'Scan Now'}
              </button>
              <button onClick={handleAddWatchDir} className="btn-primary flex items-center gap-1.5 text-xs">
                <FolderOpen size={13} />
                Add Directory
              </button>
            </div>
          </div>

          {/* Fallback text input for browser mode */}
          {showDirInput && (
            <div className="mb-3 bg-bg-surface border border-border-default rounded-lg p-3 flex items-center gap-2">
              <FolderOpen size={14} className="text-text-muted flex-shrink-0" />
              <input
                ref={dirInputRef}
                type="text"
                value={dirInputValue}
                onChange={(e) => setDirInputValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleConfirmDirInput()
                  if (e.key === 'Escape') { setShowDirInput(false); setDirInputValue('') }
                }}
                placeholder="Paste directory path..."
                className="input-base text-sm flex-1"
              />
              <button onClick={handleConfirmDirInput} disabled={!dirInputValue.trim()} className="btn-primary text-xs">Confirm</button>
              <button onClick={() => { setShowDirInput(false); setDirInputValue('') }} className="btn-ghost p-1"><X size={13} /></button>
            </div>
          )}

          {scanResult && (
            <div className="mb-3 text-xs text-accent-primary bg-accent-primary/10 px-3 py-2 rounded">
              {scanResult}
            </div>
          )}
          {settings.watchDirs.length === 0 ? (
            <div className="card-base text-center py-6">
              <p className="text-sm text-text-muted">No watch directories configured.</p>
              <p className="text-xs text-text-disabled mt-1">Add directories to auto-discover projects with PROJECT_STATE.md.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {settings.watchDirs.map((dir) => (
                <div key={dir} className="card-base flex items-center gap-3 group">
                  <Folder size={16} className="text-text-muted flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="font-mono text-xs text-text-muted truncate">{dir}</div>
                  </div>
                  <button
                    onClick={() => handleRemoveWatchDir(dir)}
                    className="btn-ghost text-xs text-accent-danger flex items-center gap-1 opacity-0 group-hover:opacity-100 transition"
                  >
                    <X size={12} />
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Tracked Projects */}
        <section>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-md font-semibold text-text-primary">Tracked Projects <span className="text-text-muted font-normal">({projects.length})</span></h3>
            <button onClick={onAdd} className="btn-primary flex items-center gap-1.5 text-xs">
              <Plus size={13} />
              Add Project
            </button>
          </div>
          <div className="space-y-2">
            {projects.map((p) => {
              const isPaused = pausedIds.has(p.id)
              return (
                <div key={p.id} className={`card-base flex items-center gap-3 group ${isPaused ? 'opacity-60' : ''}`}>
                  <Folder size={16} className="text-text-muted flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="font-semibold text-sm text-text-primary truncate">{p.name}</span>
                      <SourceBadge source={p.source} />
                      {p.category && <CategoryBadge category={p.category} />}
                    </div>
                    {p.path && <div className="font-mono text-xs text-text-muted truncate">{p.path}</div>}
                    {!p.path && p.description && <div className="text-xs text-text-muted truncate">{p.description}</div>}
                    <div className="flex items-center gap-2 mt-1">
                      {isPaused ? (
                        <span className="text-[10px] text-accent-warning flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-accent-warning inline-block" />
                          Paused
                        </span>
                      ) : (
                        <span className="text-[10px] text-accent-primary flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-accent-primary inline-block" />
                          Active
                        </span>
                      )}
                      <span className="text-[10px] text-text-muted">• Last sync: {timeAgo(p.lastUpdated)}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition">
                    {!isPaused && (
                      <button
                        onClick={() => handlePauseProject(p)}
                        className="btn-ghost text-xs flex items-center gap-1"
                        title="Pause tracking"
                      >
                        <Pause size={11} />
                        Pause
                      </button>
                    )}
                    <button
                      onClick={() => handleRemoveProject(p)}
                      className="btn-ghost text-xs text-accent-danger flex items-center gap-1"
                      title="Remove project"
                    >
                      <X size={12} />
                      Remove
                    </button>
                  </div>
                </div>
              )
            })}

            {projects.some((p) => p.source === 'discovered' && !p.path) && (
              <div className="card-base flex items-center gap-3 border-accent-warning/30">
                <AlertTriangle size={16} className="text-accent-warning flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="text-[10px] text-accent-warning mt-1 flex items-center gap-1">
                    <AlertTriangle size={10} />
                    Some discovered projects have missing paths
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Preferences */}
        <section>
          <h3 className="text-md font-semibold text-text-primary mb-3">Preferences</h3>
          <div className="card-base space-y-4">
            <Toggle label="Auto-refresh on file change" enabled />
            <Toggle label="Start on system boot" enabled />
            <Toggle label="Show change notifications" enabled />
            <Toggle label="Show stalled project warnings (7+ days)" enabled />
            <Toggle label="Show weekly summary banner" enabled />

            <div className="pt-3 border-t border-border-default">
              <label className="text-sm font-medium text-text-secondary mb-2 block">Theme</label>
              <div className="flex gap-2">
                <button className="px-3 py-2 rounded border border-accent-bridge bg-accent-bridge/10 text-accent-bridge text-sm flex items-center gap-2 cursor-pointer">
                  <Moon size={14} />
                  Dark
                </button>
                <button disabled className="px-3 py-2 rounded border border-border-default text-text-disabled text-sm flex items-center gap-2 cursor-not-allowed">
                  <Sun size={14} />
                  Light (Phase 2)
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* About */}
        <section>
          <h3 className="text-md font-semibold text-text-primary mb-3">About</h3>
          <div className="card-base">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-text-disabled mb-1">Version</div>
                <div className="text-sm font-mono text-text-primary">0.1.0 — MVP</div>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-wider text-text-disabled mb-1">Storage</div>
                <div className="text-sm text-text-primary flex items-center gap-2">
                  Electron userData dir
                  <button className="btn-ghost text-xs flex items-center gap-1">
                    <ExternalLink size={11} />
                    Open
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Help & Feedback */}
        <section>
          <h3 className="text-md font-semibold text-text-primary mb-3">Help & Feedback</h3>
          <a
            href="https://tally.so/r/xXvg1y"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 h-11 bg-accent-bridge hover:bg-teal-500 text-bg-base rounded-md font-medium transition-colors cursor-pointer"
          >
            <Star size={16} />
            Give us your feedback
          </a>
        </section>
      </div>
    </div>
  )
}

function Toggle({ label, enabled: defaultEnabled }: { label: string; enabled: boolean }) {
  const [on, setOn] = useState(defaultEnabled)
  return (
    <div className="flex items-center justify-between">
      <span className="text-sm text-text-secondary">{label}</span>
      <button
        onClick={() => setOn(!on)}
        className={`relative w-9 h-5 rounded-full transition cursor-pointer ${on ? 'bg-accent-primary' : 'bg-bg-surface-2'}`}
      >
        <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${on ? 'left-[18px]' : 'left-0.5'}`} />
      </button>
    </div>
  )
}
