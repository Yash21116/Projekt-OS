import { useState, useRef, useEffect } from 'react'
import { ChevronDown, Check } from 'lucide-react'

interface Option<T extends string | number> {
  value: T
  label: string
}

interface Props<T extends string | number> {
  value: T
  options: Option<T>[]
  onChange: (value: T) => void
  placeholder?: string
  className?: string
  width?: string
}

/**
 * Custom dropdown matching the charcoal glass theme.
 * Replaces native <select> for visual consistency.
 */
export function Dropdown<T extends string | number>({
  value,
  options,
  onChange,
  placeholder = 'Select...',
  className = '',
  width = 'w-full',
}: Props<T>) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  // Close on outside click
  useEffect(() => {
    if (!open) return
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  // Close on Escape
  useEffect(() => {
    if (!open) return
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [open])

  const selected = options.find((o) => o.value === value)

  return (
    <div ref={ref} className={`relative ${width} ${className}`}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-3 py-2 rounded text-sm text-text-primary cursor-pointer transition"
        style={{
          background: 'rgba(255, 255, 255, 0.04)',
          backdropFilter: 'blur(10px)',
          WebkitBackdropFilter: 'blur(10px)',
          border: '1px solid rgba(255, 255, 255, 0.08)',
        }}
      >
        <span className={selected ? 'text-text-primary' : 'text-text-muted'}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown size={14} className={`text-text-muted transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          className="absolute left-0 right-0 top-full mt-1 z-50 rounded overflow-hidden py-1 max-h-72 overflow-y-auto animate-fade-in"
          style={{
            background: 'rgba(20, 20, 22, 0.95)',
            backdropFilter: 'blur(24px) saturate(140%)',
            WebkitBackdropFilter: 'blur(24px) saturate(140%)',
            border: '1px solid rgba(255, 255, 255, 0.10)',
            boxShadow:
              'inset 0 1px 0 rgba(255, 255, 255, 0.08), 0 16px 40px -8px rgba(0, 0, 0, 0.75), 0 0 0 1px rgba(0, 0, 0, 0.4)',
          }}
        >
          {options.map((opt) => {
            const isSelected = opt.value === value
            return (
              <button
                key={String(opt.value)}
                type="button"
                onClick={() => { onChange(opt.value); setOpen(false) }}
                className={`w-full px-3 py-2 text-left text-sm flex items-center justify-between transition cursor-pointer ${
                  isSelected
                    ? 'text-accent-bridge bg-white/[0.04]'
                    : 'text-text-secondary hover:bg-white/[0.06] hover:text-text-primary'
                }`}
              >
                <span>{opt.label}</span>
                {isSelected && <Check size={13} className="text-accent-bridge flex-shrink-0" />}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
