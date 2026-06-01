import type { Project, ProjectStatus } from '../types'
import { StatusBadge, SourceBadge, CategoryBadge } from './Badge'
import { STATUS_CLASSES, STATUS_COLORS, timeAgo, isStalled, daysSince, changedSince } from '../utils'
import { mockNextSteps } from '../mockData'
import { AlertTriangle, Clock } from 'lucide-react'

interface Props {
  project: Project
  onClick: () => void
}

export function ProjectCard({ project, onClick }: Props) {
  // Fallback to 'Planning' if status is an unrecognised value (e.g. raw text from a project_state.md)
  const c = STATUS_CLASSES[project.status as ProjectStatus] ?? STATUS_CLASSES['Planning']
  const steps = mockNextSteps[project.id]?.filter((s) => !s.completed).slice(0, 3) ?? []
  const stalled = isStalled(project.lastUpdated)
  const recentlyChanged = changedSince(project.lastUpdated, 4 * 60 * 60 * 1000)
  const daysInPhase = daysSince(project.lastUpdated)
  const isDeployed = project.deployed === true

  // Left bar: gradient when deployed, solid class otherwise
  const statusHex = STATUS_COLORS[project.status as ProjectStatus] ?? STATUS_COLORS['Planning']
  const leftBarStyle: React.CSSProperties = isDeployed
    ? { background: `linear-gradient(to bottom, ${statusHex}, #22c55e)` }
    : {}

  return (
    <button
      onClick={onClick}
      className="card-base card-hover text-left w-full relative overflow-hidden group"
    >
      {/* Status color bar — gradient when deployed */}
      <div
        className={`absolute left-0 top-0 bottom-0 w-[3px] ${isDeployed ? '' : c.border}`}
        style={leftBarStyle}
      />

      {/* Change-since-last-session dot */}
      {recentlyChanged && (
        <div
          className="absolute top-3 right-3 w-2 h-2 rounded-full bg-accent-bridge animate-pulse-subtle"
          title="Changed since last session"
        />
      )}

      <div className="pl-3">
        {/* Header: status + deployed badge + source */}
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-1.5">
            <StatusBadge status={project.status} />
            {isDeployed && (
              <span
                className="text-[9px] px-1.5 py-0.5 rounded font-bold uppercase tracking-wide"
                style={{
                  background: 'rgba(34,197,94,0.15)',
                  border: '1px solid rgba(34,197,94,0.30)',
                  color: '#4ade80',
                }}
              >
                Live
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <SourceBadge source={project.source} />
          </div>
        </div>

        {/* Name */}
        <h3 className="font-semibold text-md text-text-primary mb-1 truncate group-hover:text-white">
          {project.name}
        </h3>

        {/* Stage / category */}
        <div className="flex items-center gap-2 mb-3 text-xs text-text-muted">
          {project.source === 'manual' && project.category ? (
            <CategoryBadge category={project.category} />
          ) : (
            <span>{project.stage ?? `Phase ${project.phase}`}</span>
          )}
        </div>

        {/* Next steps */}
        {steps.length > 0 && (
          <div className="mb-3 pb-3 border-b border-border-subtle">
            <div className="text-[10px] uppercase tracking-wider text-text-disabled mb-1">
              Next
            </div>
            <ul className="space-y-0.5">
              {steps.map((s) => (
                <li key={s.id} className="text-xs text-text-secondary truncate">
                  • {s.text}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Footer: time + stalled indicator */}
        <div className="flex items-center justify-between text-[11px] text-text-muted">
          <span className="flex items-center gap-1">
            <Clock size={11} />
            {timeAgo(project.lastUpdated)}
          </span>
          {stalled && (
            <span className="flex items-center gap-1 text-accent-warning" title="Stalled — no activity 7+ days">
              <AlertTriangle size={11} />
              {daysInPhase}d
            </span>
          )}
        </div>
      </div>
    </button>
  )
}
