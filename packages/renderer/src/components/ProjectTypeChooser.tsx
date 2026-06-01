import { Modal } from './Modal'
import { Folder, Sparkles } from 'lucide-react'

interface Props {
  open: boolean
  onClose: () => void
  onChoose: (type: 'discovered' | 'manual') => void
}

export function ProjectTypeChooser({ open, onClose, onChoose }: Props) {
  return (
    <Modal open={open} onClose={onClose} title="Add New Project" width="max-w-xl">
      <p className="text-sm text-text-secondary mb-5 text-center">
        How would you like to add this project?
      </p>
      <div className="grid grid-cols-2 gap-4">
        <button
          onClick={() => onChoose('discovered')}
          className="group p-6 rounded-lg border-2 border-border-default hover:border-accent-bridge transition flex flex-col items-center text-center cursor-pointer hover:bg-bg-surface-2"
        >
          <div className="w-14 h-14 rounded-full bg-bg-surface-2 group-hover:bg-accent-bridge/10 flex items-center justify-center mb-3 transition">
            <Folder size={28} className="text-text-muted group-hover:text-accent-bridge transition" />
          </div>
          <h3 className="font-semibold text-text-primary mb-1">Existing Folder</h3>
          <p className="text-xs text-text-muted leading-relaxed">
            Has a <code className="font-mono text-text-secondary">project_state.md</code> file already
          </p>
        </button>

        <button
          onClick={() => onChoose('manual')}
          className="group p-6 rounded-lg border-2 border-border-default hover:border-accent-bridge transition flex flex-col items-center text-center cursor-pointer hover:bg-bg-surface-2"
        >
          <div className="w-14 h-14 rounded-full bg-bg-surface-2 group-hover:bg-accent-bridge/10 flex items-center justify-center mb-3 transition">
            <Sparkles size={28} className="text-accent-bridge" />
          </div>
          <h3 className="font-semibold text-text-primary mb-1">Create New</h3>
          <p className="text-xs text-text-muted leading-relaxed">
            Manual entry for any kind of project (coding, learning, business, life)
          </p>
        </button>
      </div>
    </Modal>
  )
}
