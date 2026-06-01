import { useState, useMemo } from 'react'
import type { Project, ProjectStatus } from '../types'
import { ProjectCard } from '../components/ProjectCard'
import { STATUS_PRIORITY } from '../utils'
import { ChevronDown, Filter, TrendingUp, CheckCircle, AlertCircle, Clock } from 'lucide-react'

interface Props {
  projects: Project[]
  search: string
  onSelect: (id: string) => void
}

type SortKey = 'priority' | 'name' | 'last-updated'

export function Overview({ projects, search, onSelect }: Props) {
  const [sort, setSort] = useState<SortKey>('priority')
  const [statusFilter, setStatusFilter] = useState<ProjectStatus | 'All'>('All')
  const [showSort, setShowSort] = useState(false)
  const [showFilter, setShowFilter] = useState(false)

  const filtered = useMemo(() => {
    let list = projects
    if (search) list = list.filter((p) => p.name.toLowerCase().includes(search.toLowerCase()))
    if (statusFilter !== 'All') list = list.filter((p) => p.status === statusFilter)
    if (sort === 'priority') list = [...list].sort((a, b) => STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status])
    else if (sort === 'name') list = [...list].sort((a, b) => a.name.localeCompare(b.name))
    else if (sort === 'last-updated') list = [...list].sort((a, b) => new Date(b.lastUpdated).getTime() - new Date(a.lastUpdated).getTime())
    return list
  }, [projects, search, statusFilter, sort])

  // Weekly summary stats
  const weeklyStats = useMemo(() => {
    const oneWeekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000
    const advanced = projects.filter((p) => new Date(p.lastUpdated).getTime() > oneWeekAgo).length
    const blocked = projects.filter((p) => p.status === 'Blocked').length
    const building = projects.filter((p) => p.status === 'Building').length
    return { advanced, blocked, building }
  }, [projects])

  const STATUSES: (ProjectStatus | 'All')[] = ['All', 'Blocked', 'Building', 'Reviewing', 'Planning', 'Deployed', 'On Hold', 'Archived']
  const SORTS: { key: SortKey; label: string }[] = [
    { key: 'priority', label: 'Priority' },
    { key: 'name', label: 'Name' },
    { key: 'last-updated', label: 'Last Updated' },
  ]

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="max-w-[1600px] mx-auto p-6">
        {/* Weekly summary banner — liquid glass with teal accent */}
        <div
          className="mb-5 p-4 rounded-lg flex items-center justify-between relative overflow-hidden"
          style={{
            background: 'rgba(255, 255, 255, 0.025)',
            border: '1px solid rgba(255, 255, 255, 0.07)',
            ['--glass-reflex-light' as string]: '1',
          }}
        >
          {/* Teal-accented lens layer */}
          <span
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 0,
              backdropFilter: 'blur(12px) url(#lg-card) saturate(135%)',
              WebkitBackdropFilter: 'blur(12px) saturate(135%)',
              zIndex: 0,
              pointerEvents: 'none',
              borderRadius: 'inherit',
            }}
          />
          {/* Teal gradient overlay — the signature accent tint */}
          <span
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 0,
              background: 'linear-gradient(135deg, rgba(45, 212, 191, 0.07) 0%, transparent 45%, rgba(34, 197, 94, 0.04) 100%)',
              zIndex: 1,
              pointerEvents: 'none',
              borderRadius: 'inherit',
            }}
          />
          {/* Glass edge reflections */}
          <span
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 0,
              zIndex: 2,
              pointerEvents: 'none',
              borderRadius: 'inherit',
              boxShadow: [
                'inset 2px 2.5px 0 -1px color-mix(in srgb, white 45%, transparent)',
                'inset 0 1px 0 0 color-mix(in srgb, white 9%, transparent)',
                'inset 0 0 0 0.5px color-mix(in srgb, white 7%, transparent)',
                'inset 0 -1px 0 0 rgba(0, 0, 0, 0.25)',
                '0 4px 24px -8px rgba(0, 0, 0, 0.45)',
              ].join(', '),
            }}
          />
          {/* Content */}
          <div className="relative flex items-center justify-between w-full" style={{ zIndex: 3 }}>
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-accent-bridge/20 flex items-center justify-center">
              <TrendingUp size={18} className="text-accent-bridge" />
            </div>
            <div>
              <div className="text-xs text-text-muted uppercase tracking-wider">This week</div>
              <div className="text-sm text-text-primary">
                <span className="font-semibold">{weeklyStats.advanced}</span> projects advanced
                {weeklyStats.blocked > 0 && (
                  <>, <span className="text-accent-danger font-semibold">{weeklyStats.blocked}</span> blocked</>
                )}
                , <span className="font-semibold">{weeklyStats.building}</span> in active build
              </div>
            </div>
          </div>
          <div className="hidden lg:flex items-center gap-4 text-xs text-text-muted">
            <span className="flex items-center gap-1.5"><CheckCircle size={12} className="text-accent-primary" /> {projects.filter((p) => p.status === 'Deployed').length} deployed</span>
            <span className="flex items-center gap-1.5"><AlertCircle size={12} className="text-accent-danger" /> {weeklyStats.blocked} need attention</span>
            <span className="flex items-center gap-1.5"><Clock size={12} className="text-accent-warning" /> {projects.filter((p) => p.status === 'On Hold').length} on hold</span>
          </div>
          </div>{/* end content wrapper */}
        </div>{/* end banner glass container */}

        {/* Title bar */}
        <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
          <h2 className="text-lg font-semibold text-text-primary">
            All Projects <span className="text-text-muted font-normal">({filtered.length})</span>
          </h2>

          {/* Sort + Filter */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative">
              <button onClick={() => { setShowSort(!showSort); setShowFilter(false) }} className="btn-secondary flex items-center gap-1.5 text-xs py-1.5">
                <span className="text-text-muted">Sort:</span>
                {SORTS.find((s) => s.key === sort)?.label}
                <ChevronDown size={12} />
              </button>
              {showSort && (
                <div className="absolute right-0 top-full mt-1 w-40 bg-bg-surface-2 border border-border-default rounded shadow-lg z-10 py-1">
                  {SORTS.map((s) => (
                    <button key={s.key} onClick={() => { setSort(s.key); setShowSort(false) }} className={`w-full px-3 py-1.5 text-left text-xs hover:bg-bg-surface transition cursor-pointer ${sort === s.key ? 'text-accent-bridge' : 'text-text-secondary'}`}>
                      {s.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="relative">
              <button onClick={() => { setShowFilter(!showFilter); setShowSort(false) }} className="btn-secondary flex items-center gap-1.5 text-xs py-1.5">
                <Filter size={11} />
                <span className="text-text-muted">Status:</span>
                {statusFilter}
                <ChevronDown size={12} />
              </button>
              {showFilter && (
                <div className="absolute right-0 top-full mt-1 w-40 bg-bg-surface-2 border border-border-default rounded shadow-lg z-10 py-1 max-h-64 overflow-y-auto">
                  {STATUSES.map((s) => (
                    <button key={s} onClick={() => { setStatusFilter(s); setShowFilter(false) }} className={`w-full px-3 py-1.5 text-left text-xs hover:bg-bg-surface transition cursor-pointer ${statusFilter === s ? 'text-accent-bridge' : 'text-text-secondary'}`}>
                      {s}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Cards grid */}
        {filtered.length === 0 ? (
          <div className="text-center py-20 text-text-muted">
            <p className="text-sm">No projects match your search.</p>
          </div>
        ) : (
          <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))' }}>
            {filtered.map((p) => (
              <ProjectCard key={p.id} project={p} onClick={() => onSelect(p.id)} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
