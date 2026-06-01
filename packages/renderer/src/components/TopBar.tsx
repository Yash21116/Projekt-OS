import { Search, Plus, ChevronLeft, RefreshCw, Star } from 'lucide-react'

interface Props {
  title?: string
  showBack?: boolean
  onBack?: () => void
  search?: string
  onSearchChange?: (v: string) => void
  searchRef?: React.RefObject<HTMLInputElement>
  onAdd?: () => void
  onRefresh?: () => void
  refreshing?: boolean
  rightSlot?: React.ReactNode
}

/* ─── TopBar glass shadow stack ─────────────────────────────────────────────
   Horizontal panel: subtle edges (melded with sidebar).
   Reduced white intensity + no bottom border for seamless blend.
──────────────────────────────────────────────────────────────────────────── */
const TOPBAR_GLASS_SHADOW = 'none'

export function TopBar({
  title,
  showBack,
  onBack,
  search,
  onSearchChange,
  searchRef,
  onAdd,
  onRefresh,
  refreshing = false,
  rightSlot,
}: Props) {
  return (
    <header
      className="h-14 flex-shrink-0 relative flex items-center px-4 gap-3"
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

      {/* ── Glass surface ── */}
      <span
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          zIndex: 2,
          pointerEvents: 'none',
          boxShadow: TOPBAR_GLASS_SHADOW,
        }}
      />

      {/* ── Content ── */}
      <div
        className="relative flex items-center gap-3 w-full"
        style={{ zIndex: 1 }}
      >
        {showBack && (
          <button
            onClick={onBack}
            className="btn-ghost flex items-center gap-1 -ml-2"
          >
            <ChevronLeft size={16} />
            <span className="text-sm">Back</span>
          </button>
        )}

        {title && (
          <h1 className="text-base font-semibold text-text-primary mr-2">
            {title}
          </h1>
        )}

        {/* Search */}
        {onSearchChange !== undefined && (
          <div className="relative flex-1 min-w-0 max-w-md">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none"
            />
            <input
              ref={searchRef}
              value={search ?? ''}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search projects..."
              className="input-base pl-9 w-full text-sm"
            />
            <div className="absolute right-2 top-1/2 -translate-y-1/2 hidden sm:flex items-center gap-1 pointer-events-none select-none">
              {(['Ctrl', 'K'] as const).map((key, i) => (
                <kbd key={key} style={{
                  display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                  padding: '2px 6px', fontSize: '10px', lineHeight: 1,
                  color: 'rgba(255,255,255,0.28)',
                  background: 'rgba(255,255,255,0.05)',
                  border: '1px solid rgba(255,255,255,0.09)',
                  borderRadius: '4px', fontWeight: 500,
                  marginLeft: i === 1 ? '2px' : 0,
                }}>
                  {key}
                </kbd>
              ))}
            </div>
          </div>
        )}

        <div className="flex-1" />

        {rightSlot}

        {/* Feedback button */}
        <a
          href="https://tally.so/r/xXvg1y"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1.5 px-3 py-1.5 hover:bg-bg-surface rounded-md text-text-secondary hover:text-accent-primary transition-colors cursor-pointer text-sm"
          title="Rate us on Tally"
          aria-label="Rate us"
        >
          <Star size={15} />
          <span className="hidden sm:inline">Rate Us</span>
        </a>

        {onRefresh && (
          <button
            onClick={onRefresh}
            disabled={refreshing}
            className="btn-ghost p-2 disabled:cursor-not-allowed"
            title={refreshing ? 'Refreshing...' : 'Refresh'}
          >
            <RefreshCw
              size={15}
              className={refreshing ? 'animate-spin text-accent-bridge' : ''}
            />
          </button>
        )}

        {onAdd && (
          <button
            onClick={onAdd}
            className="btn-primary flex items-center gap-1.5 text-sm"
          >
            <Plus size={15} />
            Add Project
          </button>
        )}
      </div>
    </header>
  )
}
