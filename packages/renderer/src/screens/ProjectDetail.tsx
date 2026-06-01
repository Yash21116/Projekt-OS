import { useState, useRef, useEffect } from 'react'
import type { Project, DetailTab, Task, Note, TaskPriority, TaskStatus, ProjectStepData, ProjectDecisionData } from '../types'
import { StatusBadge, SourceBadge, CategoryBadge } from '../components/Badge'

import { mockNextSteps, mockNotes, mockDecisions, mockTimeline, mockTasks } from '../mockData'
import { timeAgo, timeOnly, shortDate, daysSince, formatPhase } from '../utils'
import {
  MoreVertical, Lock, Unlock, Plus, FileText, GitBranch,
  Clock as ClockIcon, StickyNote, CheckSquare, ChevronRight,
  X, Check, GripVertical, Archive, Trash2, Info, History,
} from 'lucide-react'
import { createTask, updateTask, createNote, deleteNote, getNotes, getTasks, getProjectState, getGitLog, isElectron } from '../lib/ipc'
import type { GitLogResult } from '../lib/ipc'
import { Dropdown } from '../components/Dropdown'

interface Props {
  project: Project
  onUpdateProject?: (id: string, updates: Partial<Project>) => void
  onDeleteProject?: (id: string) => void
  onBack?: () => void
}

const STATUS_OPTIONS: Array<Project['status']> = ['Blocked', 'Building', 'Reviewing', 'Planning', 'Deployed', 'On Hold', 'Archived']
const PHASE_LABELS = ['Inception', 'Planning', 'Execution', 'Validation', 'Retrospective']

const TABS: { key: DetailTab; label: string; icon: typeof FileText }[] = [
  { key: 'state', label: 'State', icon: FileText },
  { key: 'decisions', label: 'Decisions', icon: GitBranch },
  { key: 'timeline', label: 'Timeline', icon: ClockIcon },
  { key: 'notes', label: 'Notes', icon: StickyNote },
  { key: 'tasks', label: 'Tasks', icon: CheckSquare },
  { key: 'git', label: 'Git', icon: History },
]

// ─── Types local to this component ───────────────────────────────────────────
type LocalStep = { id: string; text: string; completed: boolean; order: number }
type LocalDecision = {
  id: string; title: string; decision: string; rationale?: string; alternatives?: string; locked: boolean
  // Fields populated from DECISIONS.md for discovered projects
  source?: 'forge'; date?: string; context?: string; category?: string; impact?: string
}
type LocalTimeline = { id: string; timestamp: string; action: string; details?: string; gateStatus?: string; skill?: string; nextAction?: string }
type LocalIssue = { id: string; title: string; severity: string; status: string; description?: string }

export function ProjectDetail({ project, onUpdateProject, onDeleteProject, onBack }: Props) {
  const [tab, setTab] = useState<DetailTab>('state')
  const isManual = project.source === 'manual'
  const [editingStatus, setEditingStatus] = useState(false)
  const [showActionsMenu, setShowActionsMenu] = useState(false)
  const [editStatus, setEditStatus] = useState<Project['status']>(project.status)
  const [editPhase, setEditPhase] = useState<number>(project.phase)
  const [editStage, setEditStage] = useState<string>(project.stage ?? '')

  const openStatusEditor = () => {
    setEditStatus(project.status)
    setEditPhase(project.phase)
    setEditStage(project.stage ?? '')
    setEditingStatus(true)
  }

  const saveStatusEdit = () => {
    if (onUpdateProject) {
      onUpdateProject(project.id, {
        status: editStatus,
        phase: editPhase,
        stage: editStage || undefined,
      })
    }
    setEditingStatus(false)
  }

  // ─── Local state — seeded from mock, then overwritten by IPC on mount ────
  const [localSteps, setLocalSteps] = useState<LocalStep[]>(() => {
    // Prefer persisted stepData (set during/after creation), fall back to mock
    if (project.stepData && project.stepData.length > 0) {
      return project.stepData.map((s) => ({ id: s.id, text: s.text, completed: s.completed, order: s.order }))
    }
    return (mockNextSteps[project.id] ?? []).map((s) => ({ id: s.id, text: s.text, completed: s.completed, order: s.order }))
  })
  const [localNotes, setLocalNotes] = useState<Note[]>(mockNotes[project.id] ?? [])
  const [localDecisions, setLocalDecisions] = useState<LocalDecision[]>(() => {
    // For manual projects, prefer persisted decisionData; fall back to mock
    if (project.source === 'manual' && project.decisionData && project.decisionData.length > 0) {
      return project.decisionData.map((d) => ({
        id: d.id, title: d.title, decision: d.decision,
        rationale: d.rationale, alternatives: d.alternatives, locked: d.locked,
      }))
    }
    return (mockDecisions[project.id] ?? []).map((d) => ({
      id: d.id, title: d.title, decision: d.decision,
      rationale: d.rationale, alternatives: d.alternatives, locked: d.locked,
    }))
  })
  const [localTimeline, setLocalTimeline] = useState<LocalTimeline[]>(
    (mockTimeline[project.id] ?? []).map((e) => ({
      id: e.id, timestamp: e.timestamp, action: e.action, details: e.details, gateStatus: e.gateStatus,
    }))
  )
  const [localTasks, setLocalTasks] = useState<Task[]>(
    mockTasks.filter((t) => t.projectId === project.id)
  )
  const [localTaskState, setLocalTaskState] = useState<Record<string, TaskStatus>>({})

  // New parsed fields from forge ecosystem
  const [parsedPhaseLabel, setParsedPhaseLabel] = useState<string | null>(null)
  const [parsedStack, setParsedStack] = useState<string | null>(null)
  const [parsedNextAction, setParsedNextAction] = useState<string | null>(null)
  const [forgeNextSteps, setForgeNextSteps] = useState<string[]>([])
  const [openIssues, setOpenIssues] = useState<LocalIssue[]>([])

  // Modal: forge log next actions
  const [showNextActionModal, setShowNextActionModal] = useState(false)

  // Inline name editing
  const [editingName, setEditingName] = useState(false)
  const [nameInput, setNameInput] = useState(project.name)
  // Sync if we navigate to a different project without unmounting
  useEffect(() => { setNameInput(project.name); setEditingName(false) }, [project.id])

  const commitNameEdit = () => {
    setEditingName(false)
    const trimmed = nameInput.trim()
    if (trimmed && trimmed !== project.name) {
      onUpdateProject?.(project.id, { name: trimmed })
    } else {
      setNameInput(project.name) // revert if empty or unchanged
    }
  }

  // Deployed override (manual checkbox, persisted via updateProject)
  const [localDeployed, setLocalDeployed] = useState<boolean>(project.deployed ?? false)

  // Git log — loaded lazily on first Git tab visit
  const [gitLog, setGitLog] = useState<GitLogResult | null>(null)
  const [gitLoading, setGitLoading] = useState(false)
  // Which commit hash is expanded (shows body)
  const [expandedCommit, setExpandedCommit] = useState<string | null>(null)

  // Skip-first-mount refs for persistence effects
  const stepsFirstMount = useRef(true)
  const decisionsFirstMount = useRef(true)

  // Load persisted notes + tasks from storage, and parse PROJECT_STATE.md if in Electron
  const [stateFileError, setStateFileError] = useState<string | null>(null)
  useEffect(() => {
    let cancelled = false
    async function loadPersisted() {
      // Always load persisted notes + tasks
      const [notes, allTasks] = await Promise.all([
        getNotes(project.id),
        getTasks(),
      ])
      if (cancelled) return
      if (notes.length > 0) setLocalNotes(notes)
      const projectTasks = allTasks.filter((t) => t.projectId === project.id)
      if (projectTasks.length > 0) setLocalTasks(projectTasks)

      // In Electron: parse the actual PROJECT_STATE.md file for discovered projects
      if (isElectron() && project.path) {
        const parsed = await getProjectState(project.path)
        if (cancelled) return
        if (!parsed) {
          setStateFileError('No PROJECT_STATE.md found in this directory')
          return
        }
        if (parsed.parseError) {
          setStateFileError(`Parse error: ${parsed.parseError}`)
          return
        }
        // Capture forge next steps for the modal (NOT seeded into user-editable list)
        if (parsed.nextSteps.length > 0) {
          setForgeNextSteps(parsed.nextSteps.map((s) => s.text))
        }
        if (parsed.sessionLogs.length > 0) {
          setLocalTimeline(parsed.sessionLogs.map((l) => ({
            id: l.id,
            timestamp: l.timestamp,
            action: l.action,
            details: l.details,
            gateStatus: l.gateStatus,
            skill: l.skill,
            nextAction: l.nextAction,
          })))
        }
        if (parsed.phaseLabel) setParsedPhaseLabel(parsed.phaseLabel)
        if (parsed.stack) setParsedStack(parsed.stack)
        if (parsed.nextAction) setParsedNextAction(parsed.nextAction)
        if (parsed.openIssues && parsed.openIssues.length > 0) {
          setOpenIssues(parsed.openIssues.map((issue) => ({
            id: issue.id,
            title: issue.title,
            severity: issue.severity,
            status: issue.status,
            description: issue.description,
          })))
        }
        if (parsed.decisions && parsed.decisions.length > 0) {
          setLocalDecisions(parsed.decisions.map((d) => ({
            id: d.id,
            title: d.title,
            decision: d.decision,
            rationale: d.rationale,
            alternatives: d.alternatives,
            locked: d.locked,
            source: 'forge' as const,
            date: d.date,
            context: d.context,
            category: d.category,
            impact: d.impact,
          })))
        }
      }
    }
    loadPersisted()
    return () => { cancelled = true }
  }, [project.id, project.path])

  // Sync localDeployed if project prop changes (e.g. after refresh overwrites projects list)
  useEffect(() => {
    setLocalDeployed(project.deployed ?? false)
  }, [project.id, project.deployed])

  // Persist steps on every change (add, toggle, reorder) — skip initial mount
  useEffect(() => {
    if (stepsFirstMount.current) { stepsFirstMount.current = false; return }
    const stepData: ProjectStepData[] = localSteps.map((s) => ({ id: s.id, text: s.text, completed: s.completed, order: s.order }))
    onUpdateProject?.(project.id, { stepData })
  }, [localSteps]) // eslint-disable-line react-hooks/exhaustive-deps

  // Persist decisions on every change — manual projects only, skip forge-sourced entries
  useEffect(() => {
    if (decisionsFirstMount.current) { decisionsFirstMount.current = false; return }
    if (!isManual) return
    const decisionData: ProjectDecisionData[] = localDecisions
      .filter((d) => !d.source)
      .map((d) => ({ id: d.id, title: d.title, decision: d.decision, rationale: d.rationale, alternatives: d.alternatives, locked: d.locked }))
    onUpdateProject?.(project.id, { decisionData })
  }, [localDecisions]) // eslint-disable-line react-hooks/exhaustive-deps

  // ─── Git log — lazy load on first Git tab visit ───────────────────────────
  useEffect(() => {
    if (tab !== 'git' || gitLog !== null || !isElectron() || !project.path) return
    let cancelled = false
    setGitLoading(true)
    getGitLog(project.path).then((result) => {
      if (!cancelled) { setGitLog(result); setGitLoading(false) }
    })
    return () => { cancelled = true }
  }, [tab, project.path, gitLog])

  // ─── State-tab: Next Steps ────────────────────────────────────────────────
  const [showStepInput, setShowStepInput] = useState(false)
  const [stepInputText, setStepInputText] = useState('')
  const stepInputRef = useRef<HTMLInputElement>(null)
  const dragIdRef = useRef<string | null>(null)

  const addStep = () => {
    const text = stepInputText.trim()
    if (!text) return
    const newStep: LocalStep = {
      id: `step-${Date.now()}`,
      text,
      completed: false,
      order: localSteps.length,
    }
    setLocalSteps((prev) => [...prev, newStep])
    setStepInputText('')
    setShowStepInput(false)
  }

  const toggleStep = (id: string) => {
    setLocalSteps((prev) => prev.map((s) => s.id === id ? { ...s, completed: !s.completed } : s))
  }

  const handleStepDragStart = (id: string) => { dragIdRef.current = id }
  const handleStepDragOver = (e: React.DragEvent, targetId: string) => {
    e.preventDefault()
    if (!dragIdRef.current || dragIdRef.current === targetId) return
    const from = localSteps.findIndex((s) => s.id === dragIdRef.current)
    const to = localSteps.findIndex((s) => s.id === targetId)
    if (from === -1 || to === -1) return
    const reordered = [...localSteps]
    const [moved] = reordered.splice(from, 1)
    reordered.splice(to, 0, moved)
    setLocalSteps(reordered)
  }
  const handleStepDrop = () => { dragIdRef.current = null }

  // ─── Notes tab ────────────────────────────────────────────────────────────
  const [showNoteInput, setShowNoteInput] = useState(false)
  const [noteText, setNoteText] = useState('')
  const [savingNote, setSavingNote] = useState(false)

  const handleSaveNote = async () => {
    const content = noteText.trim()
    if (!content) return
    setSavingNote(true)
    try {
      const created = await createNote(project.id, content)
      const newNote: Note = created ?? {
        id: `note-${Date.now()}`,
        projectId: project.id,
        content,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }
      setLocalNotes([newNote, ...localNotes])
      setNoteText('')
      setShowNoteInput(false)
    } finally {
      setSavingNote(false)
    }
  }

  const handleDeleteNote = (id: string) => {
    setLocalNotes(localNotes.filter((n) => n.id !== id))
    deleteNote(id).catch(() => {})
  }

  // ─── Decisions tab ────────────────────────────────────────────────────────
  const [showDecisionForm, setShowDecisionForm] = useState(false)
  const [decisionForm, setDecisionForm] = useState({ title: '', decision: '', rationale: '', alternatives: '' })

  const handleSaveDecision = () => {
    if (!decisionForm.title.trim() || !decisionForm.decision.trim()) return
    const newD: LocalDecision = {
      id: `dec-${Date.now()}`,
      title: decisionForm.title.trim(),
      decision: decisionForm.decision.trim(),
      rationale: decisionForm.rationale.trim() || undefined,
      alternatives: decisionForm.alternatives.trim() || undefined,
      locked: false,
    }
    setLocalDecisions((prev) => [newD, ...prev])
    setDecisionForm({ title: '', decision: '', rationale: '', alternatives: '' })
    setShowDecisionForm(false)
  }

  // ─── Tasks tab ────────────────────────────────────────────────────────────
  const [showTaskForm, setShowTaskForm] = useState(false)
  const [taskForm, setTaskForm] = useState({ title: '', priority: '' as TaskPriority | '', deadline: '' })
  const [submittingTask, setSubmittingTask] = useState(false)

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!taskForm.title.trim()) return
    setSubmittingTask(true)
    try {
      const created = await createTask({
        title: taskForm.title.trim(),
        projectId: project.id,
        priority: (taskForm.priority as TaskPriority) || undefined,
        deadline: taskForm.deadline || undefined,
        status: 'Pending',
      })
      const newTask: Task = created ?? {
        id: `task-${Date.now()}`,
        title: taskForm.title.trim(),
        projectId: project.id,
        priority: (taskForm.priority as TaskPriority) || undefined,
        deadline: taskForm.deadline || undefined,
        status: 'Pending',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }
      setLocalTasks([newTask, ...localTasks])
      setTaskForm({ title: '', priority: '', deadline: '' })
      setShowTaskForm(false)
    } finally {
      setSubmittingTask(false)
    }
  }

  const handleToggleTask = (t: Task) => {
    const current = localTaskState[t.id] ?? t.status
    const next: TaskStatus = current === 'Completed' ? 'Pending' : 'Completed'
    setLocalTaskState({ ...localTaskState, [t.id]: next })
    updateTask(t.id, { status: next }).catch(() => {})
  }

  // ─── Timeline tab ─────────────────────────────────────────────────────────
  const [showTimelineForm, setShowTimelineForm] = useState(false)
  const [timelineAction, setTimelineAction] = useState('')

  const handleLogEntry = () => {
    const action = timelineAction.trim()
    if (!action) return
    const newEntry: LocalTimeline = {
      id: `tl-${Date.now()}`,
      timestamp: new Date().toISOString(),
      action,
    }
    setLocalTimeline([newEntry, ...localTimeline])
    setTimelineAction('')
    setShowTimelineForm(false)
  }

  // ─── Timeline grouping — newest-first ────────────────────────────────────
  const timelineByDate = [...localTimeline]
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .reduce<Record<string, LocalTimeline[]>>((acc, e) => {
      const d = shortDate(e.timestamp)
      if (!acc[d]) acc[d] = []
      acc[d].push(e)
      return acc
    }, {})

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="max-w-[1600px] mx-auto p-6">
        {/* Header */}
        <div className="mb-5">
          <div className="flex items-start justify-between mb-3 gap-3 flex-wrap">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <StatusBadge status={project.status} />
              {editingName ? (
                <input
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  onBlur={commitNameEdit}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') e.currentTarget.blur()
                    if (e.key === 'Escape') { setNameInput(project.name); setEditingName(false) }
                  }}
                  className="text-2xl font-bold bg-transparent border-b-2 border-accent-primary outline-none text-text-primary min-w-0 flex-1"
                  style={{ maxWidth: '100%' }}
                  autoFocus
                />
              ) : (
                <h1
                  className="text-2xl font-bold text-text-primary truncate cursor-text hover:text-accent-bridge transition-colors"
                  onClick={() => setEditingName(true)}
                  title="Click to rename"
                >
                  {project.name}
                </h1>
              )}
              <SourceBadge source={project.source} />
              {project.category && <CategoryBadge category={project.category} />}
            </div>
            <div className="relative">
              <button
                onClick={() => setShowActionsMenu((v) => !v)}
                className="btn-secondary flex items-center gap-1.5 text-xs cursor-pointer"
              >
                <MoreVertical size={14} />
                Actions
              </button>
              {showActionsMenu && (
                <>
                  {/* Backdrop to close */}
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setShowActionsMenu(false)}
                  />
                  <div
                    className="absolute right-0 top-full mt-1 z-50 min-w-[160px] rounded-md py-1 overflow-hidden"
                    style={{
                      background: 'rgba(20, 20, 22, 0.96)',
                      backdropFilter: 'blur(16px)',
                      border: '1px solid rgba(255,255,255,0.09)',
                      boxShadow: '0 8px 32px -8px rgba(0,0,0,0.7)',
                    }}
                  >
                    <button
                      onClick={() => {
                        onUpdateProject?.(project.id, { status: 'Archived', isActive: false })
                        setShowActionsMenu(false)
                        // Navigate back — project will disappear from the active list
                        setTimeout(() => onBack?.(), 150)
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-text-secondary hover:bg-white/5 hover:text-text-primary transition cursor-pointer"
                    >
                      <Archive size={13} className="text-text-muted" />
                      Archive project
                    </button>
                    <button
                      onClick={() => {
                        setShowActionsMenu(false)
                        if (window.confirm(`Permanently delete "${project.name}"?\n\nThis cannot be undone.`)) {
                          onDeleteProject?.(project.id)
                        }
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-accent-danger hover:bg-accent-danger/10 transition cursor-pointer"
                    >
                      <Trash2 size={13} />
                      Delete project
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
          {project.description && (
            <p className="text-sm text-text-secondary mb-2 max-w-3xl">{project.description}</p>
          )}
          {project.path && (
            <p className="font-mono text-xs text-text-muted mb-2">{project.path}</p>
          )}
          <div className="flex items-center gap-3 text-xs text-text-muted">
            <span>{formatPhase(project.phase)}</span>
            <span>•</span>
            <span>Last updated {timeAgo(project.lastUpdated)}</span>
            <span>•</span>
            <span>Added {timeAgo(project.dateAdded)}</span>
          </div>
        </div>

        {/* Tabs — Git tab only shows for projects with a filesystem path */}
        <div className="border-b border-border-default mb-5 flex items-center gap-1 overflow-x-auto" style={{ scrollbarWidth: 'none' }}>
          {TABS.filter((t) => t.key !== 'git' || !!project.path).map(({ key, label, icon: Icon }) => {
            const active = tab === key
            const counts: Record<DetailTab, number> = {
              state: 0,
              decisions: localDecisions.length,
              timeline: localTimeline.length,
              notes: localNotes.length,
              tasks: localTasks.length,
              git: gitLog?.commits.length ?? 0,
            }
            const showCount = key !== 'state' && counts[key] > 0
            return (
              <button key={key} onClick={() => setTab(key)} className={`px-4 py-2.5 text-sm font-medium border-b-2 flex items-center gap-2 transition cursor-pointer -mb-px ${active ? 'border-accent-primary text-text-primary' : 'border-transparent text-text-muted hover:text-text-secondary'}`}>
                <Icon size={14} />
                {label}
                {showCount && (
                  <span className={`ml-1 px-1.5 py-0 text-[10px] rounded-full ${active ? 'bg-accent-primary/20 text-accent-primary' : 'bg-bg-surface-2 text-text-muted'}`}>
                    {counts[key]}
                  </span>
                )}
              </button>
            )
          })}
        </div>

        {/* ── State tab ── */}
        {tab === 'state' && (
          <div className="space-y-5 max-w-4xl">
            {/* Browser-mode filesystem notice for discovered projects */}
            {!isElectron() && project.source === 'discovered' && (
              <div
                className="flex items-start gap-3 px-4 py-3 rounded-lg text-xs"
                style={{ background: 'rgba(37,99,235,0.10)', border: '1px solid rgba(37,99,235,0.25)' }}
              >
                <span className="text-blue-400 mt-0.5 flex-shrink-0">ℹ</span>
                <div className="text-text-secondary">
                  <span className="font-semibold text-text-primary">Browser mode — filesystem access disabled.</span>
                  {' '}Run <code className="font-mono bg-white/5 px-1 rounded">npm run dev</code> (Electron) to parse your PROJECT_STATE.md and see real project data here.
                </div>
              </div>
            )}
            {/* State file parse error */}
            {stateFileError && (
              <div
                className="flex items-start gap-3 px-4 py-3 rounded-lg text-xs"
                style={{ background: 'rgba(245,158,11,0.10)', border: '1px solid rgba(245,158,11,0.25)' }}
              >
                <span className="text-yellow-400 mt-0.5 flex-shrink-0">⚠</span>
                <div className="text-text-secondary">{stateFileError}</div>
              </div>
            )}
            {/* Status & Phase */}
            <Section
              title="Status & Phase"
              rightAction={isManual && (
                editingStatus ? (
                  <div className="flex items-center gap-1">
                    <button onClick={saveStatusEdit} className="btn-ghost text-xs text-accent-primary flex items-center gap-1">
                      <Check size={11} /> Save
                    </button>
                    <button onClick={() => setEditingStatus(false)} className="btn-ghost text-xs flex items-center gap-1">
                      <X size={11} /> Cancel
                    </button>
                  </div>
                ) : (
                  <button onClick={openStatusEditor} className="btn-ghost text-xs">Edit</button>
                )
              )}
            >
              {editingStatus ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 p-4">
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-text-disabled mb-1">Status</div>
                    <Dropdown<string>
                      value={editStatus}
                      options={STATUS_OPTIONS.map((s) => ({ value: s, label: s }))}
                      onChange={(v) => setEditStatus(v as Project['status'])}
                    />
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-text-disabled mb-1">Phase</div>
                    <Dropdown<number>
                      value={editPhase}
                      options={PHASE_LABELS.map((label, i) => ({ value: i, label: `${i} — ${label}` }))}
                      onChange={setEditPhase}
                    />
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-text-disabled mb-1">Stage</div>
                    <input
                      type="text"
                      value={editStage}
                      onChange={(e) => setEditStage(e.target.value)}
                      placeholder="e.g. Market Research"
                      className="input-base w-full text-sm"
                    />
                  </div>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 p-4">
                    <Field label="Status" value={project.status} />
                    <Field
                      label="Phase"
                      value={
                        parsedPhaseLabel
                          ? `${project.phase} — ${parsedPhaseLabel}`
                          : project.phase != null && PHASE_LABELS[project.phase]
                            ? `${project.phase} — ${PHASE_LABELS[project.phase]}`
                            : String(project.phase ?? '—')
                      }
                    />
                    <Field label="Stage" value={project.stage ?? '—'} />
                    {parsedStack && <Field label="Stack" value={parsedStack} />}
                  </div>
                  {/* Deployment override — available for all project types */}
                  <div
                    className="px-4 py-2.5 flex items-center gap-2.5"
                    style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}
                  >
                    <input
                      id="deployed-toggle"
                      type="checkbox"
                      checked={localDeployed}
                      onChange={(e) => {
                        setLocalDeployed(e.target.checked)
                        onUpdateProject?.(project.id, { deployed: e.target.checked })
                      }}
                      className="w-3.5 h-3.5 rounded accent-green-500 cursor-pointer"
                    />
                    <label htmlFor="deployed-toggle" className="text-xs text-text-secondary cursor-pointer select-none">
                      Manually mark as deployed
                    </label>
                    {localDeployed && (
                      <span
                        className="ml-1 text-[9px] px-1.5 py-0.5 rounded font-bold uppercase tracking-wide"
                        style={{ background: 'rgba(34,197,94,0.15)', border: '1px solid rgba(34,197,94,0.30)', color: '#4ade80' }}
                      >
                        Live
                      </span>
                    )}
                  </div>
                </>
              )}
            </Section>

            {/* Next Steps */}
            <Section
              title="Next Steps"
              rightAction={(
                <div className="flex items-center gap-1">
                  {(parsedNextAction || forgeNextSteps.length > 0) && (
                    <button
                      onClick={() => setShowNextActionModal(true)}
                      className="btn-ghost p-1 text-indigo-400 hover:text-indigo-300 transition"
                      title="View forge log next actions"
                    >
                      <Info size={13} />
                    </button>
                  )}
                  <button
                    onClick={() => { setShowStepInput(true); setTimeout(() => stepInputRef.current?.focus(), 50) }}
                    className="btn-ghost text-xs flex items-center gap-1"
                  >
                    <Plus size={11} /> Add
                  </button>
                </div>
              )}
            >
              <div className="p-3">
                {(() => {
                  const activeSteps = localSteps.filter((s) => !s.completed)
                  return (
                    <div className="space-y-1">
                      {activeSteps.length === 0 && !showStepInput && (
                        <p className="text-xs text-text-muted italic px-1">No next steps — add one below</p>
                      )}
                      {activeSteps.map((s) => (
                        <div
                          key={s.id}
                          draggable
                          onDragStart={() => handleStepDragStart(s.id)}
                          onDragOver={(e) => handleStepDragOver(e, s.id)}
                          onDrop={handleStepDrop}
                          className="flex items-center gap-2 group py-1 px-1 rounded hover:bg-bg-surface-2/40 transition cursor-grab active:cursor-grabbing"
                        >
                          <GripVertical size={13} className="text-text-disabled opacity-0 group-hover:opacity-100 transition flex-shrink-0" />
                          <button
                            onClick={() => toggleStep(s.id)}
                            className="w-4 h-4 rounded border border-border-strong hover:border-accent-primary flex items-center justify-center flex-shrink-0 transition cursor-pointer"
                          >
                            {/* empty — unchecked */}
                          </button>
                          <span className="text-sm flex-1 text-text-secondary">{s.text}</span>
                        </div>
                      ))}
                      {showStepInput && (
                        <div className="flex items-center gap-2 pt-1">
                          <div className="w-4 h-4 flex-shrink-0" />
                          <input
                            ref={stepInputRef}
                            type="text"
                            value={stepInputText}
                            onChange={(e) => setStepInputText(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') addStep()
                              if (e.key === 'Escape') { setShowStepInput(false); setStepInputText('') }
                            }}
                            placeholder="New step... (Enter to save)"
                            className="input-base text-sm flex-1"
                          />
                          <button onClick={addStep} className="btn-primary text-xs px-2 py-1">Add</button>
                          <button onClick={() => { setShowStepInput(false); setStepInputText('') }} className="btn-ghost p-1">
                            <X size={13} />
                          </button>
                        </div>
                      )}
                    </div>
                  )
                })()}
              </div>
            </Section>

            {/* Tracked Steps — completed steps move here */}
            {localSteps.some((s) => s.completed) && (
              <Section title={`Tracked Steps (${localSteps.filter((s) => s.completed).length})`}>
                <div className="p-3 space-y-1">
                  {localSteps.filter((s) => s.completed).map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center gap-2 group py-1 px-1 rounded hover:bg-bg-surface-2/40 transition"
                    >
                      <button
                        onClick={() => toggleStep(s.id)}
                        className="w-4 h-4 rounded border border-accent-primary bg-accent-primary flex items-center justify-center flex-shrink-0 transition cursor-pointer hover:bg-accent-primary/70"
                        title="Unmark as tracked"
                      >
                        <Check size={10} className="text-white" strokeWidth={3} />
                      </button>
                      <span className="text-sm flex-1 line-through text-text-muted">{s.text}</span>
                    </div>
                  ))}
                </div>
              </Section>
            )}

            {/* Activity summary */}
            <Section title="Activity Summary">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 p-4">
                <Field label="Time in current phase" value={`${daysSince(project.lastUpdated)} days`} />
                <Field label="Last activity" value={timeAgo(project.lastUpdated)} />
                <Field label="Total tasks" value={`${localTasks.length} (${localTasks.filter((t) => (localTaskState[t.id] ?? t.status) === 'Completed').length} done)`} />
              </div>
            </Section>

            {/* Open Issues */}
            {openIssues.length > 0 && (
              <Section title={`Open Issues (${openIssues.length})`}>
                <div className="divide-y divide-border-default">
                  {openIssues.map((issue) => {
                    const severityColor: Record<string, string> = {
                      CRITICAL: 'text-red-400 bg-red-500/10 border-red-500/20',
                      MAJOR:    'text-orange-400 bg-orange-500/10 border-orange-500/20',
                      MINOR:    'text-yellow-400 bg-yellow-500/10 border-yellow-500/20',
                      LOW:      'text-text-muted bg-white/5 border-white/10',
                    }
                    const colorCls = severityColor[issue.severity] ?? severityColor.LOW
                    return (
                      <div key={issue.id} className="flex items-start gap-3 px-4 py-3">
                        <span className={`text-[10px] px-1.5 py-0.5 rounded border font-bold uppercase flex-shrink-0 mt-0.5 ${colorCls}`}>
                          {issue.severity}
                        </span>
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-medium text-text-primary">{issue.title}</div>
                          {issue.description && (
                            <p className="text-xs text-text-muted mt-0.5 leading-relaxed">{issue.description}</p>
                          )}
                        </div>
                        <span className={`text-[10px] px-1.5 py-0.5 rounded font-semibold flex-shrink-0 ${
                          issue.status === 'RESOLVED' ? 'bg-accent-primary/10 text-accent-primary' :
                          issue.status === 'BLOCKED'  ? 'bg-accent-danger/10 text-accent-danger' :
                          issue.status === 'DEFERRED' ? 'bg-accent-warning/10 text-accent-warning' :
                          'bg-white/5 text-text-muted'
                        }`}>
                          {issue.status}
                        </span>
                      </div>
                    )
                  })}
                </div>
              </Section>
            )}

            {/* Recent changes */}
            {localTimeline.length > 0 && (
              <Section title="Recent Changes (Since Last Session)">
                <ul className="p-3 space-y-2">
                  {localTimeline.slice(0, 3).map((e) => (
                    <li key={e.id} className="flex items-start gap-3 text-sm">
                      <span className="text-text-muted font-mono text-xs whitespace-nowrap">{timeAgo(e.timestamp)}</span>
                      <span className="text-text-secondary">{e.action}</span>
                      {e.gateStatus && (
                        <span className={`text-[10px] px-1.5 py-0.5 rounded uppercase font-bold ${e.gateStatus === 'PASSED' ? 'bg-accent-primary/20 text-accent-primary' : 'bg-accent-warning/20 text-accent-warning'}`}>
                          {e.gateStatus}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </Section>
            )}
          </div>
        )}

        {/* ── Decisions tab ── */}
        {tab === 'decisions' && (
          <div className="space-y-3 max-w-4xl">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-text-muted">{localDecisions.length} logged decisions</p>
              {isManual && (
                <button
                  onClick={() => setShowDecisionForm(!showDecisionForm)}
                  className="btn-secondary flex items-center gap-1.5 text-xs"
                >
                  <Plus size={12} />
                  Log Decision
                </button>
              )}
            </div>

            {showDecisionForm && (
              <div className="rounded-lg p-4 space-y-3 mb-2" style={{ background: 'rgba(255,255,255,0.04)', backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)', border: '1px solid rgba(255,255,255,0.09)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.06)' }}>
                <div className="flex items-center justify-between">
                  <span className="text-xs uppercase tracking-wider font-semibold text-text-muted">New Decision</span>
                  <button onClick={() => setShowDecisionForm(false)} className="btn-ghost p-1"><X size={13} /></button>
                </div>
                <input
                  type="text"
                  placeholder="Title (required)"
                  value={decisionForm.title}
                  onChange={(e) => setDecisionForm({ ...decisionForm, title: e.target.value })}
                  className="input-base w-full text-sm"
                />
                <textarea
                  placeholder="Decision (required)"
                  value={decisionForm.decision}
                  onChange={(e) => setDecisionForm({ ...decisionForm, decision: e.target.value })}
                  rows={2}
                  className="input-base w-full text-sm resize-none"
                />
                <input
                  type="text"
                  placeholder="Rationale (optional)"
                  value={decisionForm.rationale}
                  onChange={(e) => setDecisionForm({ ...decisionForm, rationale: e.target.value })}
                  className="input-base w-full text-sm"
                />
                <input
                  type="text"
                  placeholder="Alternatives considered (optional)"
                  value={decisionForm.alternatives}
                  onChange={(e) => setDecisionForm({ ...decisionForm, alternatives: e.target.value })}
                  className="input-base w-full text-sm"
                />
                <div className="flex justify-end gap-2">
                  <button onClick={() => setShowDecisionForm(false)} className="btn-secondary text-xs">Cancel</button>
                  <button
                    onClick={handleSaveDecision}
                    disabled={!decisionForm.title.trim() || !decisionForm.decision.trim()}
                    className="btn-primary text-xs"
                  >
                    Save Decision
                  </button>
                </div>
              </div>
            )}

            {localDecisions.length === 0 && !showDecisionForm && (
              <p className="text-sm text-text-muted italic">No decisions logged yet.</p>
            )}
            {[...localDecisions].sort((a, b) => {
              // Dated items (forge): sort newest-first. Undated items (manual, no date field): keep at top.
              if (!a.date && !b.date) return 0
              if (!a.date) return -1
              if (!b.date) return 1
              return new Date(b.date).getTime() - new Date(a.date).getTime()
            }).map((d) => (
              <div key={d.id} className="card-base group">
                <div className="flex items-start justify-between mb-2">
                  <div className="flex items-center gap-2 flex-wrap min-w-0">
                    {d.locked ? <Lock size={14} className="text-accent-primary flex-shrink-0" /> : <Unlock size={14} className="text-text-muted flex-shrink-0" />}
                    <h4 className="font-semibold text-text-primary">{d.title}</h4>
                    {d.locked && <span className="text-[10px] px-1.5 py-0.5 rounded bg-accent-primary/20 text-accent-primary uppercase font-bold">Locked</span>}
                    {d.category && <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-500/10 border border-indigo-500/20 text-indigo-400">{d.category}</span>}
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0 ml-2">
                    {d.source === 'forge' && d.context && (
                      <span className="text-[10px] text-text-muted font-mono">{d.context}</span>
                    )}
                    {d.date && <span className="text-[10px] text-text-disabled">{d.date}</span>}
                  </div>
                </div>
                <div className="text-sm text-text-secondary mb-2"><span className="text-text-muted">Decision: </span>{d.decision}</div>
                {d.rationale && <div className="text-sm text-text-secondary mb-1"><span className="text-text-muted">Rationale: </span>{d.rationale}</div>}
                {d.alternatives && <div className="text-sm text-text-secondary mb-1"><span className="text-text-muted">Alternatives: </span>{d.alternatives}</div>}
                {d.impact && <div className="text-sm text-text-secondary"><span className="text-text-muted">Impact: </span>{d.impact}</div>}
              </div>
            ))}
          </div>
        )}

        {/* ── Timeline tab ── */}
        {tab === 'timeline' && (
          <div className="space-y-5 max-w-4xl">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-text-muted">{localTimeline.length} events</p>
              {isManual && (
                <button
                  onClick={() => setShowTimelineForm(!showTimelineForm)}
                  className="btn-secondary flex items-center gap-1.5 text-xs"
                >
                  <Plus size={12} />
                  Log Entry
                </button>
              )}
            </div>

            {showTimelineForm && (
              <div className="rounded-lg p-4 space-y-3 mb-2" style={{ background: 'rgba(255,255,255,0.04)', backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)', border: '1px solid rgba(255,255,255,0.09)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.06)' }}>
                <div className="flex items-center justify-between">
                  <span className="text-xs uppercase tracking-wider font-semibold text-text-muted">New Timeline Entry</span>
                  <button onClick={() => setShowTimelineForm(false)} className="btn-ghost p-1"><X size={13} /></button>
                </div>
                <input
                  type="text"
                  placeholder="Describe what happened..."
                  value={timelineAction}
                  onChange={(e) => setTimelineAction(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') handleLogEntry() }}
                  className="input-base w-full text-sm"
                  autoFocus
                />
                <div className="flex justify-end gap-2">
                  <button onClick={() => setShowTimelineForm(false)} className="btn-secondary text-xs">Cancel</button>
                  <button onClick={handleLogEntry} disabled={!timelineAction.trim()} className="btn-primary text-xs">Log Entry</button>
                </div>
              </div>
            )}

            {Object.entries(timelineByDate).map(([date, entries]) => (
              <div key={date}>
                <div className="flex items-center gap-3 mt-5 mb-3 first:mt-0">
                  <span className="text-[10px] uppercase tracking-widest font-semibold text-text-disabled whitespace-nowrap">{date}</span>
                  <span className="flex-1 h-px" style={{ background: 'rgba(255,255,255,0.07)' }} />
                </div>
                <div className="space-y-2 border-l-2 border-border-default pl-4 ml-1">
                  {entries.map((e) => (
                    <div key={e.id} className="card-base relative">
                      <div className="absolute -left-[22px] top-5 w-2.5 h-2.5 rounded-full bg-accent-bridge border-2 border-bg-base" />
                      <div className="flex items-center gap-3 mb-1 flex-wrap">
                        <span className="font-mono text-xs text-text-muted">{timeOnly(e.timestamp)}</span>
                        {e.skill && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 font-mono">
                            {e.skill}
                          </span>
                        )}
                        {e.gateStatus && (
                          <span className={`text-[10px] px-1.5 py-0.5 rounded uppercase font-bold ${e.gateStatus === 'PASSED' ? 'bg-accent-primary/20 text-accent-primary' : 'bg-accent-warning/20 text-accent-warning'}`}>
                            {e.gateStatus}
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-text-secondary">{e.action}</p>
                      {e.details && <p className="text-xs text-text-muted mt-1 whitespace-pre-line">{e.details}</p>}
                      {e.nextAction && (
                        <p className="text-xs mt-1.5 flex items-start gap-1.5">
                          <span className="text-indigo-400 flex-shrink-0">→</span>
                          <span className="text-text-muted">{e.nextAction}</span>
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
            {localTimeline.length === 0 && <p className="text-sm text-text-muted italic">No timeline entries.</p>}
          </div>
        )}

        {/* ── Notes tab ── */}
        {tab === 'notes' && (
          <div className="space-y-3 max-w-4xl">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-text-muted">{localNotes.length} notes</p>
              <button
                onClick={() => setShowNoteInput(!showNoteInput)}
                className="btn-secondary flex items-center gap-1.5 text-xs"
              >
                <Plus size={12} />
                New Note
              </button>
            </div>

            {showNoteInput && (
              <div className="rounded-lg p-4 space-y-3" style={{ background: 'rgba(255,255,255,0.04)', backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)', border: '1px solid rgba(255,255,255,0.09)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.06)' }}>
                <div className="flex items-center justify-between">
                  <span className="text-xs uppercase tracking-wider font-semibold text-text-muted">New Note</span>
                  <button onClick={() => { setShowNoteInput(false); setNoteText('') }} className="btn-ghost p-1"><X size={13} /></button>
                </div>
                <textarea
                  autoFocus
                  placeholder="Write your note..."
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  rows={4}
                  className="input-base w-full text-sm resize-none"
                />
                <div className="flex justify-end gap-2">
                  <button onClick={() => { setShowNoteInput(false); setNoteText('') }} className="btn-secondary text-xs">Cancel</button>
                  <button onClick={handleSaveNote} disabled={savingNote || !noteText.trim()} className="btn-primary text-xs">
                    {savingNote ? 'Saving...' : 'Save Note'}
                  </button>
                </div>
              </div>
            )}

            {localNotes.length === 0 && !showNoteInput && (
              <p className="text-sm text-text-muted italic">No notes yet. Add your first.</p>
            )}
            {localNotes.map((n) => (
              <div key={n.id} className="card-base group">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs text-text-muted">Edited {timeAgo(n.updatedAt)}</span>
                  <button
                    onClick={() => handleDeleteNote(n.id)}
                    className="btn-ghost p-1 text-accent-danger opacity-0 group-hover:opacity-100 transition"
                    title="Delete note"
                  >
                    <X size={13} />
                  </button>
                </div>
                <p className="text-sm text-text-secondary whitespace-pre-wrap leading-relaxed">{n.content}</p>
              </div>
            ))}
          </div>
        )}

        {/* ── Git tab ── */}
        {tab === 'git' && (
          <div className="space-y-5 max-w-4xl">
            {/* Loading */}
            {gitLoading && (
              <div className="flex items-center gap-2 text-sm text-text-muted">
                <div className="w-3 h-3 rounded-full border-2 border-accent-bridge border-t-transparent animate-spin" />
                Loading git history…
              </div>
            )}

            {/* Not a git repo */}
            {!gitLoading && gitLog && !gitLog.isGitRepo && (
              <div
                className="flex items-start gap-3 px-4 py-3 rounded-lg text-xs"
                style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)' }}
              >
                <span className="text-text-disabled mt-0.5 flex-shrink-0">ℹ</span>
                <p className="text-text-muted">Not a git repository — no commit history available.</p>
              </div>
            )}

            {/* No commits yet */}
            {!gitLoading && gitLog?.isGitRepo && gitLog.commits.length === 0 && (
              <p className="text-sm text-text-muted italic">No commits yet.</p>
            )}

            {/* Browser mode note (no Electron) */}
            {!isElectron() && !gitLoading && (
              <div
                className="flex items-start gap-3 px-4 py-3 rounded-lg text-xs"
                style={{ background: 'rgba(37,99,235,0.10)', border: '1px solid rgba(37,99,235,0.25)' }}
              >
                <span className="text-blue-400 mt-0.5 flex-shrink-0">ℹ</span>
                <span className="text-text-secondary">
                  <span className="font-semibold text-text-primary">Browser mode</span> — git log requires Electron.
                </span>
              </div>
            )}

            {/* Commit timeline */}
            {!gitLoading && gitLog?.isGitRepo && gitLog.commits.length > 0 && (() => {
              const byDate = gitLog.commits.reduce<Record<string, typeof gitLog.commits>>((acc, c) => {
                const d = shortDate(c.timestamp)
                if (!acc[d]) acc[d] = []
                acc[d].push(c)
                return acc
              }, {})
              return (
                <>
                  <p className="text-sm text-text-muted">{gitLog.commits.length} commits</p>
                  {Object.entries(byDate).map(([date, commits]) => (
                    <div key={date}>
                      <div className="flex items-center gap-3 mt-5 mb-3 first:mt-0">
                        <span className="text-[10px] uppercase tracking-widest font-semibold text-text-disabled whitespace-nowrap">{date}</span>
                        <span className="flex-1 h-px" style={{ background: 'rgba(255,255,255,0.07)' }} />
                      </div>
                      <div className="space-y-2 border-l-2 border-border-default pl-4 ml-1">
                        {commits.map((c) => {
                          const isExpanded = expandedCommit === c.fullHash
                          const hasBody = !!c.body
                          return (
                            <div
                              key={c.fullHash}
                              className={`card-base relative transition-all ${hasBody ? 'cursor-pointer hover:bg-bg-surface-2/60' : ''}`}
                              onClick={() => hasBody && setExpandedCommit(isExpanded ? null : c.fullHash)}
                            >
                              <div className="absolute -left-[22px] top-5 w-2.5 h-2.5 rounded-full bg-accent-bridge border-2 border-bg-base" />
                              <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                                {/* Hash chip — semi-transparent neon green */}
                                <code className="text-[10px] px-1.5 py-0.5 rounded font-mono font-bold"
                                  style={{ background: 'rgba(57,255,20,0.12)', border: '1px solid rgba(57,255,20,0.45)', color: '#39ff14' }}>
                                  {c.hash}
                                </code>
                                {/* HEAD/local branch — indigo */}
                                {c.currentBranch && (
                                  <span className="text-[10px] px-1.5 py-0.5 rounded font-bold"
                                    style={{ background: 'rgba(99,102,241,0.20)', border: '1px solid rgba(99,102,241,0.40)', color: '#c7d2fe' }}>
                                    {c.currentBranch}
                                  </span>
                                )}
                                {/* Remote branches (origin/*) — cyan */}
                                {c.branches.filter(b => b !== c.currentBranch && b.startsWith('origin/')).map(b => (
                                  <span key={b} className="text-[10px] px-1.5 py-0.5 rounded font-medium"
                                    style={{ background: 'rgba(6,182,212,0.14)', border: '1px solid rgba(6,182,212,0.28)', color: '#67e8f9' }}>
                                    {b}
                                  </span>
                                ))}
                                {/* Other local branches — green */}
                                {c.branches.filter(b => b !== c.currentBranch && !b.startsWith('origin/')).map(b => (
                                  <span key={b} className="text-[10px] px-1.5 py-0.5 rounded font-medium"
                                    style={{ background: 'rgba(34,197,94,0.12)', border: '1px solid rgba(34,197,94,0.25)', color: '#86efac' }}>
                                    {b}
                                  </span>
                                ))}
                                <span className="ml-auto text-[10px] font-mono flex-shrink-0" style={{ color: 'rgba(255,255,255,0.35)' }}>
                                  {timeAgo(c.timestamp)}
                                </span>
                                {hasBody && (
                                  <span className="text-[10px] text-text-disabled flex-shrink-0">
                                    {isExpanded ? '▲' : '▼'}
                                  </span>
                                )}
                              </div>
                              <p className="text-sm font-medium leading-snug text-text-primary">{c.subject}</p>
                              {c.author && (
                                <p className="text-[11px] mt-0.5" style={{ color: 'rgba(255,255,255,0.38)' }}>{c.author}</p>
                              )}
                              {/* Expandable body */}
                              {isExpanded && c.body && (
                                <pre
                                  className="mt-3 text-xs text-text-secondary whitespace-pre-wrap leading-relaxed font-sans"
                                  style={{ borderTop: '1px solid rgba(255,255,255,0.07)', paddingTop: '10px' }}
                                >
                                  {c.body}
                                </pre>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  ))}
                </>
              )
            })()}
          </div>
        )}

        {/* ── Next Action Modal (forge log) ── */}
        {showNextActionModal && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            style={{ background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(4px)' }}
            onClick={() => setShowNextActionModal(false)}
          >
            <div
              className="relative max-w-md w-full rounded-xl p-5 space-y-4"
              style={{
                background: 'rgba(16,16,20,0.96)',
                backdropFilter: 'blur(24px) saturate(140%)',
                WebkitBackdropFilter: 'blur(24px) saturate(140%)',
                border: '1px solid rgba(255,255,255,0.12)',
                boxShadow: '0 24px 64px -12px rgba(0,0,0,0.85)',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-text-primary">Forge Log — Next Actions</h3>
                <button onClick={() => setShowNextActionModal(false)} className="btn-ghost p-1 cursor-pointer">
                  <X size={14} />
                </button>
              </div>
              <p className="text-[10px] uppercase tracking-wider text-text-disabled">
                Read-only · sourced from PROJECT_STATE.md
              </p>
              {parsedNextAction && (
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-text-disabled mb-1.5">Next Action</div>
                  <p className="text-sm text-text-secondary leading-relaxed">{parsedNextAction}</p>
                </div>
              )}
              {forgeNextSteps.length > 0 && (
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-text-disabled mb-1.5">Logged Steps</div>
                  <ul className="space-y-1.5">
                    {forgeNextSteps.map((step, i) => (
                      <li key={i} className="text-sm text-text-secondary flex items-start gap-2">
                        <span className="text-text-disabled mt-0.5 flex-shrink-0">•</span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {!parsedNextAction && forgeNextSteps.length === 0 && (
                <p className="text-sm text-text-muted italic">No next actions in forge log.</p>
              )}
            </div>
          </div>
        )}

        {/* ── Tasks tab ── */}
        {tab === 'tasks' && (
          <div className="space-y-2 max-w-4xl">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-text-muted">{localTasks.length} tasks</p>
              <button
                onClick={() => setShowTaskForm(!showTaskForm)}
                className="btn-secondary flex items-center gap-1.5 text-xs"
              >
                <Plus size={12} />
                New Task
              </button>
            </div>

            {showTaskForm && (
              <form onSubmit={handleCreateTask} className="rounded-lg p-4 space-y-3 mb-2" style={{ background: 'rgba(255,255,255,0.04)', backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)', border: '1px solid rgba(255,255,255,0.09)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.06)' }}>
                <div className="flex items-center justify-between">
                  <span className="text-xs uppercase tracking-wider font-semibold text-text-muted">New Task</span>
                  <button type="button" onClick={() => setShowTaskForm(false)} className="btn-ghost p-1"><X size={13} /></button>
                </div>
                <input
                  type="text"
                  placeholder="Task title (required)"
                  value={taskForm.title}
                  onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
                  className="input-base w-full text-sm"
                  autoFocus
                  required
                />
                <div className="flex gap-3">
                  <select
                    value={taskForm.priority}
                    onChange={(e) => setTaskForm({ ...taskForm, priority: e.target.value as TaskPriority | '' })}
                    className="input-base text-xs flex-1"
                  >
                    <option value="">Priority</option>
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                  </select>
                  <input
                    type="date"
                    value={taskForm.deadline}
                    onChange={(e) => setTaskForm({ ...taskForm, deadline: e.target.value })}
                    className="input-base text-xs flex-1"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setShowTaskForm(false)} className="btn-secondary text-xs">Cancel</button>
                  <button type="submit" disabled={submittingTask || !taskForm.title.trim()} className="btn-primary text-xs">
                    {submittingTask ? 'Adding...' : 'Add Task'}
                  </button>
                </div>
              </form>
            )}

            {localTasks.length === 0 && !showTaskForm && (
              <p className="text-sm text-text-muted italic">No tasks for this project.</p>
            )}
            {localTasks.map((t) => {
              const effectiveStatus = localTaskState[t.id] ?? t.status
              const isDone = effectiveStatus === 'Completed'
              return (
                <div key={t.id} className="card-base flex items-start gap-3">
                  <button
                    onClick={() => handleToggleTask(t)}
                    className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center transition cursor-pointer flex-shrink-0 ${isDone ? 'bg-accent-primary border-accent-primary' : 'border-border-strong hover:border-accent-primary'}`}
                  >
                    {isDone && <ChevronRight size={11} className="text-white" />}
                  </button>
                  <div className="flex-1">
                    <div className={`text-sm font-medium ${isDone ? 'line-through text-text-muted' : 'text-text-primary'}`}>{t.title}</div>
                    {t.description && <div className="text-xs text-text-muted mt-1">{t.description}</div>}
                    <div className="flex items-center gap-2 mt-1.5 text-xs">
                      {t.deadline && <span className="text-text-muted">Due {timeAgo(t.deadline)}</span>}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

function Section({ title, children, rightAction }: { title: string; children: React.ReactNode; rightAction?: React.ReactNode }) {
  return (
    <div
      className="rounded-lg overflow-hidden"
      style={{
        background: 'rgba(255,255,255,0.04)',
        backdropFilter: 'blur(20px) saturate(140%)',
        WebkitBackdropFilter: 'blur(20px) saturate(140%)',
        border: '1px solid rgba(255,255,255,0.08)',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.06), 0 4px 24px -6px rgba(0,0,0,0.4)',
      }}
    >
      <div
        className="px-4 py-2.5 flex items-center justify-between"
        style={{ borderBottom: '1px solid rgba(255,255,255,0.07)', background: 'rgba(255,255,255,0.025)' }}
      >
        <h3 className="text-xs uppercase tracking-wider font-semibold text-text-muted">{title}</h3>
        {rightAction}
      </div>
      {children}
    </div>
  )
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[10px] uppercase tracking-wider text-text-disabled mb-1">{label}</div>
      <div className="text-sm font-medium text-text-primary">{value}</div>
    </div>
  )
}
