import { useState, useMemo, useRef } from 'react'
import type { Task, TaskStatus, TaskPriority, Project } from '../types'
import { PriorityBadge, StatusBadge } from '../components/Badge'
import { shortDate } from '../utils'
import { Plus, Filter, ChevronDown, Check, Folder, X } from 'lucide-react'
import { Dropdown } from '../components/Dropdown'
import { createTask, updateTask } from '../lib/ipc'

interface Props {
  tasks: Task[]
  projects: Project[]
  onTaskCreate: (task: Task) => void
}

interface NewTaskForm {
  title: string
  projectId: string
  priority: TaskPriority | ''
  deadline: string
}

const EMPTY_FORM: NewTaskForm = { title: '', projectId: '', priority: '', deadline: '' }

export function TaskManager({ tasks, projects, onTaskCreate }: Props) {
  const [projectFilter, setProjectFilter] = useState<string>('All')
  const [statusFilter, setStatusFilter] = useState<TaskStatus | 'All'>('All')
  const [showProjFilter, setShowProjFilter] = useState(false)
  const [showStatusFilter, setShowStatusFilter] = useState(false)
  const [taskState, setTaskState] = useState<Record<string, TaskStatus>>({})
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState<NewTaskForm>(EMPTY_FORM)
  const [submitting, setSubmitting] = useState(false)
  const titleRef = useRef<HTMLInputElement>(null)

  const projectsById = useMemo(() => Object.fromEntries(projects.map((p) => [p.id, p])), [projects])

  const effective = (t: Task): TaskStatus => taskState[t.id] ?? t.status

  const filtered = useMemo(() => {
    let list = tasks
    if (projectFilter !== 'All') list = list.filter((t) => t.projectId === projectFilter)
    if (statusFilter !== 'All') list = list.filter((t) => effective(t) === statusFilter)
    return list
  }, [tasks, projectFilter, statusFilter, taskState])

  // Group by deadline
  const now = Date.now()
  const sections: { key: string; label: string; tasks: Task[] }[] = useMemo(() => {
    const today: Task[] = []
    const week: Task[] = []
    const later: Task[] = []
    const none: Task[] = []
    const completed: Task[] = []

    filtered.forEach((t) => {
      if (effective(t) === 'Completed') return completed.push(t)
      if (!t.deadline) return none.push(t)
      const dt = new Date(t.deadline).getTime()
      const days = Math.ceil((dt - now) / (24 * 60 * 60 * 1000))
      if (days <= 1) today.push(t)
      else if (days <= 7) week.push(t)
      else later.push(t)
    })

    return [
      { key: 'today', label: 'Today & Tomorrow', tasks: today },
      { key: 'week', label: 'This Week', tasks: week },
      { key: 'later', label: 'Later', tasks: later },
      { key: 'none', label: 'No Deadline', tasks: none },
      { key: 'done', label: 'Completed', tasks: completed },
    ].filter((s) => s.tasks.length > 0)
  }, [filtered, taskState, now])

  const STATUSES: (TaskStatus | 'All')[] = ['All', 'Pending', 'In Progress', 'Completed']

  const handleToggle = (t: Task) => {
    const isDone = effective(t) === 'Completed'
    const next: TaskStatus = isDone ? 'Pending' : 'Completed'
    setTaskState({ ...taskState, [t.id]: next })
    // Fire-and-forget IPC
    updateTask(t.id, { status: next }).catch(() => {})
  }

  const openForm = () => {
    setForm(EMPTY_FORM)
    setShowForm(true)
    setTimeout(() => titleRef.current?.focus(), 50)
  }

  const closeForm = () => {
    setShowForm(false)
    setForm(EMPTY_FORM)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.title.trim()) return
    setSubmitting(true)
    try {
      const newTask = await createTask({
        title: form.title.trim(),
        projectId: form.projectId || undefined,
        priority: (form.priority as TaskPriority) || undefined,
        deadline: form.deadline || undefined,
        status: 'Pending',
      })
      if (newTask) {
        onTaskCreate(newTask)
      } else {
        // Fallback local task when not in Electron
        const fallback: Task = {
          id: `local-${Date.now()}`,
          title: form.title.trim(),
          projectId: form.projectId || undefined,
          priority: (form.priority as TaskPriority) || undefined,
          deadline: form.deadline || undefined,
          status: 'Pending',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        }
        onTaskCreate(fallback)
      }
      closeForm()
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex-1 overflow-y-auto" onClick={() => { setShowProjFilter(false); setShowStatusFilter(false) }}>
      <div className="max-w-5xl mx-auto p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-2xl font-bold text-text-primary">
            Tasks <span className="text-text-muted font-normal text-lg">({filtered.length})</span>
          </h2>
          <button onClick={openForm} className="btn-primary flex items-center gap-1.5 text-sm">
            <Plus size={14} />
            New Task
          </button>
        </div>

        {/* Inline new task form */}
        {showForm && (
          <form
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="mb-5 bg-bg-surface border border-border-default rounded-lg p-4 space-y-3"
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs uppercase tracking-wider font-semibold text-text-muted">New Task</span>
              <button type="button" onClick={closeForm} className="btn-ghost p-1">
                <X size={14} />
              </button>
            </div>
            <input
              ref={titleRef}
              type="text"
              placeholder="Task title (required)"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="input-base w-full text-sm"
              required
            />
            <div className="flex items-center gap-3">
              <Dropdown<string>
                value={form.projectId}
                options={[
                  { value: '', label: 'No project' },
                  ...projects.map((p) => ({ value: p.id, label: p.name })),
                ]}
                onChange={(v) => setForm({ ...form, projectId: v })}
                placeholder="No project"
              />
              <Dropdown<string>
                value={form.priority}
                options={[
                  { value: '', label: 'Any priority' },
                  { value: 'Low', label: 'Low' },
                  { value: 'Medium', label: 'Medium' },
                  { value: 'High', label: 'High' },
                ]}
                onChange={(v) => setForm({ ...form, priority: v as TaskPriority | '' })}
                placeholder="Priority"
              />
              <input
                type="date"
                value={form.deadline}
                onChange={(e) => setForm({ ...form, deadline: e.target.value })}
                className="input-base text-xs flex-1"
              />
            </div>
            <div className="flex items-center gap-2 justify-end">
              <button type="button" onClick={closeForm} className="btn-secondary text-xs">Cancel</button>
              <button type="submit" disabled={submitting || !form.title.trim()} className="btn-primary text-xs">
                {submitting ? 'Adding...' : 'Add Task'}
              </button>
            </div>
          </form>
        )}

        {/* Filters */}
        <div className="flex items-center gap-2 mb-5">
          <div className="relative">
            <button
              onClick={(e) => { e.stopPropagation(); setShowProjFilter(!showProjFilter); setShowStatusFilter(false) }}
              className="btn-secondary flex items-center gap-1.5 text-xs py-1.5"
            >
              <Filter size={11} />
              <span className="text-text-muted">Project:</span>
              {projectFilter === 'All' ? 'All' : (projectsById[projectFilter]?.name ?? 'Unknown').slice(0, 22)}
              <ChevronDown size={12} />
            </button>
            {showProjFilter && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute top-full mt-1 w-56 bg-bg-surface-2 border border-border-default rounded shadow-lg z-10 py-1 max-h-72 overflow-y-auto"
              >
                <button onClick={() => { setProjectFilter('All'); setShowProjFilter(false) }} className={`w-full px-3 py-1.5 text-left text-xs hover:bg-bg-surface transition cursor-pointer ${projectFilter === 'All' ? 'text-accent-bridge' : 'text-text-secondary'}`}>All Projects</button>
                {projects.map((p) => (
                  <button key={p.id} onClick={() => { setProjectFilter(p.id); setShowProjFilter(false) }} className={`w-full px-3 py-1.5 text-left text-xs hover:bg-bg-surface transition cursor-pointer ${projectFilter === p.id ? 'text-accent-bridge' : 'text-text-secondary'}`}>
                    {p.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="relative">
            <button
              onClick={(e) => { e.stopPropagation(); setShowStatusFilter(!showStatusFilter); setShowProjFilter(false) }}
              className="btn-secondary flex items-center gap-1.5 text-xs py-1.5"
            >
              <Filter size={11} />
              <span className="text-text-muted">Status:</span>
              {statusFilter}
              <ChevronDown size={12} />
            </button>
            {showStatusFilter && (
              <div onClick={(e) => e.stopPropagation()} className="absolute top-full mt-1 w-36 bg-bg-surface-2 border border-border-default rounded shadow-lg z-10 py-1">
                {STATUSES.map((s) => (
                  <button key={s} onClick={() => { setStatusFilter(s); setShowStatusFilter(false) }} className={`w-full px-3 py-1.5 text-left text-xs hover:bg-bg-surface transition cursor-pointer ${statusFilter === s ? 'text-accent-bridge' : 'text-text-secondary'}`}>
                    {s}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Task sections */}
        {sections.length === 0 ? (
          <div className="text-center py-20 text-text-muted">
            <p className="text-sm">No tasks match your filters.</p>
          </div>
        ) : (
          <div className="space-y-6">
            {sections.map((section) => (
              <div key={section.key}>
                <h3 className="text-xs uppercase tracking-wider text-text-disabled mb-2 font-semibold">{section.label}</h3>
                <div className="space-y-2">
                  {section.tasks.map((t) => {
                    const proj = t.projectId ? projectsById[t.projectId] : null
                    const isDone = effective(t) === 'Completed'
                    const isInProgress = effective(t) === 'In Progress'
                    return (
                      <div key={t.id} className="card-base flex items-start gap-3 group">
                        <button
                          onClick={() => handleToggle(t)}
                          className={`mt-0.5 w-5 h-5 rounded border-2 flex items-center justify-center transition cursor-pointer flex-shrink-0 ${
                            isDone
                              ? 'bg-accent-primary border-accent-primary'
                              : isInProgress
                                ? 'border-accent-warning bg-accent-warning/20'
                                : 'border-border-strong hover:border-accent-primary'
                          }`}
                          title={isDone ? 'Mark incomplete' : 'Mark complete'}
                        >
                          {isDone && <Check size={12} className="text-white" strokeWidth={3} />}
                          {isInProgress && <span className="w-1.5 h-1.5 rounded-full bg-accent-warning" />}
                        </button>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-3">
                            <div className={`text-sm font-medium ${isDone ? 'line-through text-text-muted' : 'text-text-primary'}`}>
                              {t.title}
                            </div>
                            <div className="flex items-center gap-2 flex-shrink-0">
                              <PriorityBadge priority={t.priority} />
                              {proj && <StatusBadge status={proj.status} />}
                            </div>
                          </div>
                          {t.description && <div className="text-xs text-text-muted mt-1">{t.description}</div>}
                          <div className="flex items-center gap-2 mt-1.5 text-xs text-text-muted">
                            {proj && <span className="flex items-center gap-1"><Folder size={11} /> {proj.name}</span>}
                            {t.deadline && <span>• Due {shortDate(t.deadline)}</span>}
                            {!t.deadline && !proj && <span>General task</span>}
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
