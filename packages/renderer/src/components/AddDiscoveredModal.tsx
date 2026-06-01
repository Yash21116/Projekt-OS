import { useState } from 'react'
import { Modal } from './Modal'
import { Folder, Check, AlertTriangle } from 'lucide-react'
import { openDirectoryDialog } from '../lib/ipc.ts'

interface Props {
  open: boolean
  onClose: () => void
  onAdd: (path: string, name?: string) => void
  onBack: () => void
}

type Validation = { state: 'idle' | 'valid' | 'duplicate' | 'missing' | 'not-found'; message?: string }

export function AddDiscoveredModal({ open, onClose, onAdd, onBack }: Props) {
  const [path, setPath] = useState('')
  const [name, setName] = useState('')
  const [validation, setValidation] = useState<Validation>({ state: 'idle' })
  const [browsing, setBrowsing] = useState(false)

  const browse = async () => {
    setBrowsing(true)
    try {
      const chosen = await openDirectoryDialog()
      if (chosen) {
        setPath(chosen)
        setValidation({ state: 'valid', message: 'Directory selected' })
        setName(chosen.split(/[\\\/]/).pop() ?? '')
      } else {
        setValidation({ state: 'not-found', message: 'No directory selected (or picker unavailable — paste path manually)' })
      }
    } catch (err) {
      setValidation({ state: 'not-found', message: String(err) })
    } finally {
      setBrowsing(false)
    }
  }

  const handlePathChange = (value: string) => {
    setPath(value)
    if (value.trim()) {
      setValidation({ state: 'valid', message: 'Path entered manually' })
    } else {
      setValidation({ state: 'idle' })
    }
  }

  const submit = () => {
    if (path && (validation.state === 'valid')) onAdd(path, name || undefined)
  }

  const handleClose = () => {
    setPath('')
    setName('')
    setValidation({ state: 'idle' })
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Add Existing Project"
      width="max-w-lg"
      footer={
        <>
          <button onClick={onBack} className="btn-ghost text-sm">Back</button>
          <button onClick={handleClose} className="btn-secondary text-sm">Cancel</button>
          <button onClick={submit} disabled={validation.state !== 'valid'} className="btn-primary text-sm disabled:opacity-50 disabled:cursor-not-allowed">
            Add Project
          </button>
        </>
      }
    >
      {/* Path input */}
      <label className="block mb-1 text-sm font-medium text-text-secondary">
        Project Path <span className="text-accent-danger">*</span>
      </label>
      <div className="flex gap-2 mb-1.5">
        <div className="flex-1 relative">
          <Folder size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none" />
          <input
            value={path}
            onChange={(e) => handlePathChange(e.target.value)}
            placeholder="/path/to/project"
            className="input-base pl-9 w-full font-mono text-sm"
          />
        </div>
        <button onClick={browse} disabled={browsing} className="btn-secondary text-sm disabled:opacity-50">
          {browsing ? 'Opening...' : 'Browse...'}
        </button>
      </div>
      {validation.state === 'valid' && (
        <p className="text-xs text-accent-primary flex items-center gap-1 mb-4">
          <Check size={12} /> {validation.message}
        </p>
      )}
      {validation.state === 'not-found' && (
        <p className="text-xs text-accent-warning flex items-center gap-1 mb-4">
          <AlertTriangle size={12} /> {validation.message ?? 'Picker unavailable — paste path manually above'}
        </p>
      )}
      {validation.state === 'duplicate' && (
        <p className="text-xs text-accent-warning flex items-center gap-1 mb-4">
          <AlertTriangle size={12} /> Project already tracked
        </p>
      )}
      {validation.state === 'idle' && <p className="text-xs text-text-muted mb-4">Click <strong>Browse…</strong> to pick a folder, or paste the full path directly into the field above.</p>}

      {/* Name */}
      <label className="block mb-1 text-sm font-medium text-text-secondary">Project Name (optional)</label>
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Auto-detected from PROJECT_OS.md" className="input-base w-full text-sm mb-4" />
    </Modal>
  )
}
