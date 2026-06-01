import type { ProjectStatus, ProjectSource, ProjectCategory } from '../types'
import { STATUS_CLASSES, CATEGORY_CLASSES } from '../utils'
import { Folder, Sparkles } from 'lucide-react'

export function StatusBadge({ status }: { status: ProjectStatus }) {
  const c = STATUS_CLASSES[status]
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-sm text-xs font-semibold uppercase tracking-wider ${c.bg} ${c.text}`}
    >
      {status}
    </span>
  )
}

export function SourceBadge({ source }: { source: ProjectSource }) {
  if (source === 'discovered') {
    return (
      <span
        title="Discovered (from project_state.md)"
        className="inline-flex items-center text-text-muted"
      >
        <Folder size={14} />
      </span>
    )
  }
  return (
    <span
      title="Manual project (created in MPCC)"
      className="inline-flex items-center text-accent-bridge"
    >
      <Sparkles size={14} />
    </span>
  )
}

export function CategoryBadge({ category }: { category?: ProjectCategory }) {
  if (!category) return null
  const cls = CATEGORY_CLASSES[category] ?? CATEGORY_CLASSES.Other
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${cls}`}>
      {category}
    </span>
  )
}

export function PriorityBadge({ priority }: { priority?: 'Low' | 'Medium' | 'High' }) {
  if (!priority) return null
  const cls =
    priority === 'High'
      ? 'bg-accent-danger/20 text-accent-danger border border-accent-danger/40'
      : priority === 'Medium'
        ? 'bg-accent-warning/20 text-accent-warning border border-accent-warning/40'
        : 'bg-text-muted/10 text-text-muted border border-text-muted/30'
  return (
    <span className={`inline-flex items-center px-1.5 py-0.5 rounded-sm text-[10px] font-bold uppercase ${cls}`}>
      {priority}
    </span>
  )
}
