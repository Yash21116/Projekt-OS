import { X } from 'lucide-react'
import { useEffect } from 'react'

interface Props {
  open: boolean
  onClose: () => void
  title?: string
  children: React.ReactNode
  footer?: React.ReactNode
  width?: string
}

/* ─── Modal glass shadow stack ───────────────────────────────────────────────
   Floating panel: light from top, corners catch at top-left.
──────────────────────────────────────────────────────────────────────────── */
const MODAL_GLASS_SHADOW = [
  /* corner catch — top-left specular */
  'inset 2px 3px 0px -1px color-mix(in srgb, white 50%, transparent)',
  /* top edge highlight */
  'inset 0 1.5px 0 0 color-mix(in srgb, white 12%, transparent)',
  /* left edge highlight */
  'inset 1px 0 0 0 color-mix(in srgb, white 8%, transparent)',
  /* hairline inner border */
  'inset 0 0 0 0.5px color-mix(in srgb, white 9%, transparent)',
  /* bottom edge shadow */
  'inset 0 -1px 0 0 rgba(0, 0, 0, 0.40)',
  /* right edge shadow */
  'inset -1px 0 0 0 rgba(0, 0, 0, 0.15)',
  /* outer drop shadow */
  '0 24px 60px -12px rgba(0, 0, 0, 0.80)',
  /* ambient glow around modal */
  '0 8px 32px -8px rgba(0, 0, 0, 0.60)',
  /* outer hairline border */
  '0 0 0 1px rgba(0, 0, 0, 0.30)',
].join(',\n  ')

export function Modal({ open, onClose, title, children, footer, width = 'max-w-md' }: Props) {
  useEffect(() => {
    if (!open) return
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [open, onClose])

  if (!open) return null

  return (
    /* Backdrop — dark scrim + heavy blur to dissolve background */
    <div
      className="fixed inset-0 z-50 flex items-center justify-center animate-fade-in"
      style={{
        background: 'rgba(0, 0, 0, 0.65)',
        backdropFilter: 'blur(6px) saturate(80%)',
        WebkitBackdropFilter: 'blur(6px) saturate(80%)',
      }}
      onClick={onClose}
    >
      {/* Modal panel — liquid glass */}
      <div
        className={`${width} w-full mx-4 rounded-lg flex flex-col max-h-[90vh] relative overflow-hidden`}
        style={{
          background: 'rgba(15, 15, 15, 0.60)',
          ['--glass-reflex-light' as string]: '1',
          ['--glass-reflex-dark' as string]: '1',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Lens layer — displaces + blurs what's behind the modal */}
        <span
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            backdropFilter: 'blur(28px) url(#lg-card) saturate(160%)',
            WebkitBackdropFilter: 'blur(28px) saturate(160%)',
            zIndex: 0,
            pointerEvents: 'none',
            borderRadius: 'inherit',
          }}
        />

        {/* Glass surface — iridescent edges */}
        <span
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 2,
            pointerEvents: 'none',
            borderRadius: 'inherit',
            boxShadow: MODAL_GLASS_SHADOW,
          }}
        />

        {/* Content — above lens */}
        <div className="relative flex flex-col flex-1 min-h-0" style={{ zIndex: 1 }}>
          {title && (
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.06] flex-shrink-0">
              <h2 className="text-md font-semibold text-text-primary">{title}</h2>
              <button
                onClick={onClose}
                className="p-1 text-text-muted hover:text-text-primary rounded cursor-pointer transition"
              >
                <X size={18} />
              </button>
            </div>
          )}
          <div className="p-5 overflow-y-auto flex-1">{children}</div>
          {footer && (
            <div className="px-5 py-3 border-t border-white/[0.06] flex items-center justify-end gap-2 flex-shrink-0">
              {footer}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
