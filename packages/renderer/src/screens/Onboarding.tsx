import { Plus, FolderKanban, Sparkles, ChevronRight } from 'lucide-react'

interface Props {
  onAdd: () => void
}

export function Onboarding({ onAdd }: Props) {
  return (
    <div className="flex-1 flex items-center justify-center p-8 overflow-y-auto">
      <div className="max-w-2xl w-full text-center">
        <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-accent-bridge to-accent-primary flex items-center justify-center mx-auto mb-6 shadow-2xl shadow-accent-bridge/20">
          <FolderKanban size={40} className="text-bg-base" />
        </div>

        <h1 className="text-3xl font-bold text-text-primary mb-3">Welcome to MPCC Dashboard</h1>
        <p className="text-md text-text-secondary mb-10">
          Your one-stop command center for tracking all your projects in one place.
        </p>

        <button onClick={onAdd} className="btn-primary inline-flex items-center gap-2 text-md py-3 px-6 mb-10">
          <Plus size={18} />
          Add Your First Project
        </button>

        <div className="grid grid-cols-2 gap-4 mt-12">
          <div className="card-base text-left">
            <div className="w-10 h-10 rounded-lg bg-bg-surface-2 flex items-center justify-center mb-3">
              <FolderKanban size={20} className="text-accent-bridge" />
            </div>
            <h3 className="font-semibold text-text-primary mb-1">Track Existing Projects</h3>
            <p className="text-sm text-text-muted">
              Point to folders with <code className="font-mono text-text-secondary">project_state.md</code> — we'll auto-read and track.
            </p>
          </div>
          <div className="card-base text-left">
            <div className="w-10 h-10 rounded-lg bg-bg-surface-2 flex items-center justify-center mb-3">
              <Sparkles size={20} className="text-accent-bridge" />
            </div>
            <h3 className="font-semibold text-text-primary mb-1">Create New Projects</h3>
            <p className="text-sm text-text-muted">
              Any kind of project — coding, learning, business, life goals. Full state tracking.
            </p>
          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-border-subtle">
          <h2 className="text-xs uppercase tracking-wider text-text-disabled mb-5">How it works</h2>
          <div className="flex items-center justify-center gap-1.5 flex-wrap">
            {[
              { n: 1, label: 'Add path' },
              { n: 2, label: 'Auto-discover' },
              { n: 3, label: 'Track changes' },
              { n: 4, label: 'Glance status' },
            ].map(({ n, label }, i, arr) => (
              <>
                <div
                  key={label}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-md text-sm"
                  style={{
                    background: 'rgba(255,255,255,0.04)',
                    border: '1px solid rgba(255,255,255,0.08)',
                  }}
                >
                  <span
                    className="flex items-center justify-center rounded-full text-[10px] font-bold flex-shrink-0"
                    style={{
                      width: '18px',
                      height: '18px',
                      background: 'rgba(45,212,191,0.15)',
                      border: '1px solid rgba(45,212,191,0.3)',
                      color: '#2DD4BF',
                    }}
                  >
                    {n}
                  </span>
                  <span className="text-text-muted">{label}</span>
                </div>
                {i < arr.length - 1 && (
                  <ChevronRight key={`arrow-${n}`} size={13} className="text-text-disabled flex-shrink-0" />
                )}
              </>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
