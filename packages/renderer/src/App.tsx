import { useState, useMemo, useEffect, useRef } from 'react'
import type { View, Project, ProjectStatus, ProjectCategory, Task } from './types'
import { Sidebar } from './components/Sidebar'
import { TopBar } from './components/TopBar'
import { Onboarding } from './screens/Onboarding'
import { Overview } from './screens/Overview'
import { ProjectDetail } from './screens/ProjectDetail'
import { TaskManager } from './screens/TaskManager'
import { Settings } from './screens/Settings'
import { ProjectTypeChooser } from './components/ProjectTypeChooser'
import { AddDiscoveredModal } from './components/AddDiscoveredModal'
import { ManualProjectForm } from './components/ManualProjectForm'
import { GlobalGlassFilters } from './components/GlobalGlassFilters'
import {
  getProjects,
  getTasks,
  createProject,
  createDiscoveredProject,
  discoverProjects,
  updateProject as ipcUpdateProject,
  deleteProject as ipcDeleteProject,
} from './lib/ipc.ts'

type ModalState = 'closed' | 'chooser' | 'discovered' | 'manual'

interface ManualFormData {
  name: string
  description?: string
  category: ProjectCategory
  status: ProjectStatus
  phase: number
  nextSteps: string[]
}

function App() {
  const [view, setView] = useState<View>('overview')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [modal, setModal] = useState<ModalState>('closed')
  const [projects, setProjects] = useState<Project[]>([])
  const [tasks, setTasks] = useState<Task[]>([])
  const [loading, setLoading] = useState(true)
  const [showOnboarding, setShowOnboarding] = useState(false)

  // Load data on mount
  useEffect(() => {
    let cancelled = false
    async function loadData() {
      try {
        const [fetchedProjects, fetchedTasks] = await Promise.all([
          getProjects(),
          getTasks(),
        ])
        if (!cancelled) {
          setProjects(fetchedProjects)
          setTasks(fetchedTasks)
        }
      } catch (err) {
        console.error('[App] Failed to load initial data:', err)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    loadData()
    return () => { cancelled = true }
  }, [])

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'n') {
        e.preventDefault()
        setModal('chooser')
      }
      if ((e.metaKey || e.ctrlKey) && e.key === ',') {
        e.preventDefault()
        setView('settings')
      }
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        // Switch to overview if not already there, then focus search
        setView('overview')
        setSelectedId(null)
        // Small delay so React can flush the view change before focusing
        setTimeout(() => searchInputRef.current?.focus(), 50)
      }
      if (e.key === 'Escape' && view === 'detail') {
        setView('overview')
        setSelectedId(null)
      }
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [view])

  const selected = useMemo(() => projects.find((p) => p.id === selectedId) ?? null, [projects, selectedId])

  const openProject = (id: string) => {
    setSelectedId(id)
    setView('detail')
  }

  const backToOverview = () => {
    setView('overview')
    setSelectedId(null)
  }

  const handleAddDiscovered = async (path: string, name?: string) => {
    const newP = await createDiscoveredProject(path, name)
    if (newP) {
      setProjects((prev) => [...prev, newP])
    } else {
      // Fallback if IPC failed
      const fallback: Project = {
        id: `p${Date.now()}`,
        name: name ?? path.split(/[\\\/]/).pop() ?? 'Untitled',
        source: 'discovered',
        path,
        status: 'Planning',
        phase: 0,
        stage: 'Just added',
        lastUpdated: new Date().toISOString(),
        dateAdded: new Date().toISOString(),
        isActive: true,
      }
      setProjects((prev) => [...prev, fallback])
    }
    setModal('closed')
  }

  const handleCreateManual = async (data: ManualFormData) => {
    const newP = await createProject(data)
    if (newP) {
      setProjects((prev) => [...prev, newP])
    } else {
      // Fallback if IPC failed
      const fallback: Project = {
        id: `p${Date.now()}`,
        name: data.name,
        source: 'manual',
        description: data.description,
        category: data.category,
        status: data.status,
        phase: data.phase,
        stage: undefined,
        lastUpdated: new Date().toISOString(),
        dateAdded: new Date().toISOString(),
        isActive: true,
      }
      setProjects((prev) => [...prev, fallback])
    }
    setModal('closed')
  }

  const searchInputRef = useRef<HTMLInputElement>(null)

  const [refreshing, setRefreshing] = useState(false)
  const [refreshFlash, setRefreshFlash] = useState(false)

  const handleRefresh = async () => {
    setRefreshing(true)
    const start = Date.now()
    try {
      const updated = await discoverProjects()
      // Ensure animation is visible for at least 700ms
      const elapsed = Date.now() - start
      if (elapsed < 700) await new Promise<void>((r) => setTimeout(r, 700 - elapsed))
      setProjects(updated)
      setRefreshFlash(true)
      setTimeout(() => setRefreshFlash(false), 1500)
    } catch (err) {
      console.error('[App] Refresh failed:', err)
    } finally {
      setRefreshing(false)
    }
  }

  // Update project (Edit status, etc.)
  const handleUpdateProject = async (id: string, updates: Partial<Project>) => {
    setProjects((prev) => prev.map((p) =>
      p.id === id ? { ...p, ...updates, lastUpdated: new Date().toISOString() } : p
    ))
    await ipcUpdateProject(id, updates)
  }

  // Delete project — removes from state + IPC + navigates back
  const handleDeleteProject = async (id: string) => {
    setProjects((prev) => prev.filter((p) => p.id !== id))
    await ipcDeleteProject(id)
    backToOverview()
  }

  // Initial loading spinner — show in both Electron + browser for clean UX
  if (loading) {
    return (
      <div className="h-full w-full flex items-center justify-center bg-bg-base text-text-primary font-sans">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 rounded-full border-2 border-accent-primary border-t-transparent animate-spin" />
          <span className="text-sm text-text-muted">Loading projects...</span>
        </div>
      </div>
    )
  }

  // Onboarding when no projects (toggle for testing)
  if (showOnboarding || (projects.length === 0 && view === 'overview')) {
    return (
      <div className="h-full w-full flex flex-col bg-bg-base text-text-primary font-sans relative">
        <GlobalGlassFilters />
        <AmbientBlobs />
        <div className="relative z-10 flex-1 flex flex-col">
          <Onboarding onAdd={() => { setShowOnboarding(false); setModal('chooser') }} />
        </div>
        {modal !== 'closed' && (
          <ModalLayer modal={modal} setModal={setModal} onAddDiscovered={handleAddDiscovered} onCreateManual={handleCreateManual} />
        )}
      </div>
    )
  }

  // Header config per view
  const titleByView: Record<View, string | undefined> = {
    overview: undefined,
    detail: undefined,
    tasks: 'Tasks',
    settings: 'Settings',
    onboarding: undefined,
  }

  return (
    <div className="h-full w-full flex bg-bg-base text-text-primary font-sans relative overflow-hidden">
      <GlobalGlassFilters />
      <AmbientBlobs />
      <div className="relative z-10 flex w-full h-full">
      <Sidebar current={view} onNavigate={(v) => { setView(v); setSelectedId(null) }} />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          title={view === 'detail' && selected ? undefined : titleByView[view]}
          showBack={view === 'detail'}
          onBack={backToOverview}
          search={view === 'overview' ? search : undefined}
          onSearchChange={view === 'overview' ? setSearch : undefined}
          searchRef={searchInputRef}
          onAdd={view === 'overview' || view === 'detail' ? () => setModal('chooser') : undefined}
          onRefresh={view === 'overview' ? handleRefresh : undefined}
          refreshing={refreshing}
          rightSlot={view === 'detail' && selected ? (
            <div className="flex items-center gap-2 text-xs text-text-muted">
              <button onClick={backToOverview} className="hover:text-accent-bridge transition cursor-pointer">Overview</button>
              <span>›</span>
              <span className="text-text-primary">{selected.name}</span>
            </div>
          ) : undefined}
        />

        {view === 'overview' && (
          <Overview
            projects={projects.filter((p) => p.isActive !== false)}
            search={search}
            onSelect={openProject}
          />
        )}
        {view === 'detail' && selected && (
          <ProjectDetail
            project={selected}
            onUpdateProject={handleUpdateProject}
            onDeleteProject={handleDeleteProject}
            onBack={backToOverview}
          />
        )}
        {view === 'tasks' && <TaskManager tasks={tasks} projects={projects} onTaskCreate={(task) => setTasks((prev) => [...prev, task])} />}
        {view === 'settings' && <Settings projects={projects} onAdd={() => setModal('chooser')} onProjectsChange={setProjects} />}
      </div>

      <ModalLayer
        modal={modal}
        setModal={setModal}
        onAddDiscovered={handleAddDiscovered}
        onCreateManual={handleCreateManual}
      />

      {/* Refresh flash banner */}
      {refreshFlash && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-md bg-accent-primary/20 border border-accent-primary/40 text-accent-primary text-xs font-medium animate-fade-in backdrop-blur-md">
          ✓ Refreshed — {projects.length} project{projects.length !== 1 ? 's' : ''} loaded
        </div>
      )}
      {refreshing && !refreshFlash && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-md bg-bg-surface/80 border border-border-default text-text-secondary text-xs font-medium backdrop-blur-md flex items-center gap-2">
          <div className="w-3 h-3 rounded-full border-2 border-accent-bridge border-t-transparent animate-spin" />
          Refreshing projects...
        </div>
      )}

      {/* Dev: toggle onboarding (remove for production) */}
      <button
        onClick={() => setShowOnboarding(!showOnboarding)}
        className="fixed bottom-3 right-3 text-[10px] px-2 py-1 rounded bg-bg-surface-2 text-text-muted opacity-30 hover:opacity-100 transition cursor-pointer z-50"
        title="Dev: toggle onboarding view"
      >
        DEV
      </button>
      </div>
    </div>
  )
}

// Ambient color blobs — large soft glows anchored at screen corners/edges,
// sweeping across to fill the full viewport with atmospheric color.
function AmbientBlobs() {
  return (
    <div
      className="absolute inset-0 overflow-hidden pointer-events-none"
      style={{ mixBlendMode: 'screen', zIndex: 0 }}
    >
      {/* Deep indigo — top-right corner, sweeps toward bottom-left */}
      <div
        className="ambient-blob animate-blob-roam-1"
        style={{
          width: '520px', height: '520px',
          top: '-8%', right: '-6%',
          background: 'radial-gradient(circle, #4F46E5 0%, #3730A3 55%, transparent 100%)',
          filter: 'blur(90px)',
          opacity: 0.65,
        }}
      />
      {/* Muted violet — top-left corner, sweeps toward bottom-right */}
      <div
        className="ambient-blob animate-blob-roam-2"
        style={{
          width: '460px', height: '460px',
          top: '-6%', left: '-8%',
          background: 'radial-gradient(circle, #7C3AED 0%, #5B21B6 55%, transparent 100%)',
          filter: 'blur(80px)',
          opacity: 0.58,
        }}
      />
      {/* Dark teal — bottom-right corner, sweeps toward top-left */}
      <div
        className="ambient-blob animate-blob-roam-3"
        style={{
          width: '480px', height: '480px',
          bottom: '-8%', right: '-5%',
          background: 'radial-gradient(circle, #0D9488 0%, #0F766E 55%, transparent 100%)',
          filter: 'blur(85px)',
          opacity: 0.55,
          animationDelay: '6s',
        }}
      />
      {/* Slate blue — bottom-left corner, sweeps toward top-right */}
      <div
        className="ambient-blob animate-blob-roam-4"
        style={{
          width: '440px', height: '440px',
          bottom: '-6%', left: '-6%',
          background: 'radial-gradient(circle, #2563EB 0%, #1D4ED8 55%, transparent 100%)',
          filter: 'blur(78px)',
          opacity: 0.50,
          animationDelay: '2s',
        }}
      />
      {/* Dark rose — center, drifts to fill mid-screen gaps */}
      <div
        className="ambient-blob animate-blob-roam-5"
        style={{
          width: '360px', height: '360px',
          top: '35%', left: '38%',
          background: 'radial-gradient(circle, #9F1239 0%, #881337 55%, transparent 100%)',
          filter: 'blur(72px)',
          opacity: 0.42,
          animationDelay: '10s',
        }}
      />
    </div>
  )
}

interface ModalLayerProps {
  modal: ModalState
  setModal: (m: ModalState) => void
  onAddDiscovered: (path: string, name?: string) => void
  onCreateManual: (data: ManualFormData) => void
}

function ModalLayer(props: ModalLayerProps) {
  const { modal, setModal, onAddDiscovered, onCreateManual } = props
  return (
    <>
      <ProjectTypeChooser
        open={modal === 'chooser'}
        onClose={() => setModal('closed')}
        onChoose={(t) => setModal(t === 'discovered' ? 'discovered' : 'manual')}
      />
      <AddDiscoveredModal
        open={modal === 'discovered'}
        onClose={() => setModal('closed')}
        onBack={() => setModal('chooser')}
        onAdd={onAddDiscovered}
      />
      <ManualProjectForm
        open={modal === 'manual'}
        onClose={() => setModal('closed')}
        onBack={() => setModal('chooser')}
        onCreate={onCreateManual}
      />
    </>
  )
}

export default App
