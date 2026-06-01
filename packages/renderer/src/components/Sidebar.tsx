import { LayoutGrid, CheckSquare, Settings as SettingsIcon, FolderKanban } from 'lucide-react'
import type { View } from '../types'

interface Props {
  current: View
  onNavigate: (v: View) => void
}

const items: { view: View; icon: typeof LayoutGrid; label: string }[] = [
  { view: 'overview', icon: LayoutGrid, label: 'Overview' },
  { view: 'tasks', icon: CheckSquare, label: 'Tasks' },
  { view: 'settings', icon: SettingsIcon, label: 'Settings' },
]

/* ─── Sidebar glass shadow stack ────────────────────────────────────────────
   Vertical panel: subtle edges (melded with topbar).
   Reduced white intensity + no right border for seamless blend.
──────────────────────────────────────────────────────────────────────────── */
const SIDEBAR_GLASS_SHADOW = 'none'

export function Sidebar({ current, onNavigate }: Props) {
  return (
    <aside
      className="w-14 flex-shrink-0 relative"
      style={{
        /* very thin stained-glass tint — lets vivid blobs show through */
        background: 'rgba(15, 15, 18, 0.40)',
        ['--glass-reflex-light' as string]: '1',
        ['--glass-reflex-dark' as string]: '1',
      }}
    >
      {/* ── Lens layer: medium blur, neutral saturation — frosted but transparent ── */}
      <span
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          backdropFilter: 'blur(14px) saturate(120%)',
          WebkitBackdropFilter: 'blur(14px) saturate(120%)',
          zIndex: 0,
          pointerEvents: 'none',
        }}
      />

      {/* ── Glass surface: iridescent edge reflections ── */}
      <span
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          zIndex: 2,
          pointerEvents: 'none',
          boxShadow: SIDEBAR_GLASS_SHADOW,
        }}
      />

      {/* ── Content — above lens, below glass overlay ── */}
      <div
        className="relative flex flex-col items-center py-3 gap-1 h-full"
        style={{ zIndex: 1 }}
      >
        {/* Logo */}
        <div className="w-9 h-9 rounded-md bg-gradient-to-br from-accent-bridge to-accent-primary flex items-center justify-center mb-4">
          <FolderKanban size={18} className="text-bg-base" />
        </div>

        {/* Nav items */}
        {items.map(({ view, icon: Icon, label }) => {
          const active = current === view
          return (
            <button
              key={view}
              onClick={() => onNavigate(view)}
              title={label}
              className={`group relative w-10 h-10 rounded-md flex items-center justify-center transition cursor-pointer ${
                active
                  ? 'text-accent-bridge'
                  : 'text-text-muted hover:text-text-primary'
              }`}
              style={
                active
                  ? {
                      background: 'rgba(45, 212, 191, 0.12)',
                      boxShadow:
                        'inset 0 0 0 1px rgba(45, 212, 191, 0.25), 0 0 20px -4px rgba(45, 212, 191, 0.3)',
                    }
                  : { background: 'transparent' }
              }
            >
              {active && (
                <div className="absolute left-0 top-1.5 bottom-1.5 w-[2px] bg-accent-bridge rounded-r" />
              )}
              <Icon size={18} strokeWidth={2} />
              {/* Tooltip — escapes aside (no overflow: hidden on parent) */}
              <span className="absolute left-12 px-2 py-1 bg-bg-surface-2 text-text-primary text-xs rounded opacity-0 pointer-events-none group-hover:opacity-100 transition whitespace-nowrap z-50 shadow-lg border border-border-default">
                {label}
              </span>
            </button>
          )
        })}
      </div>
    </aside>
  )
}
