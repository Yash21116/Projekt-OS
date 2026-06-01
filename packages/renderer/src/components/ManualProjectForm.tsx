import { useState, useEffect } from 'react'
import { Modal } from './Modal'
import { EditableList } from './EditableList'
import { Dropdown } from './Dropdown'
import type { ProjectStatus, ProjectCategory } from '../types'

interface Props {
  open: boolean
  onClose: () => void
  onCreate: (data: {
    name: string
    description?: string
    category: ProjectCategory
    status: ProjectStatus
    phase: number
    nextSteps: string[]
  }) => void
  onBack: () => void
}

const STATUSES: ProjectStatus[] = ['Planning', 'Building', 'Reviewing', 'Deployed', 'Blocked', 'On Hold', 'Archived']
const CATEGORIES: ProjectCategory[] = ['Coding', 'Learning', 'Business', 'Personal', 'Research', 'Other']
const PHASES = [
  { value: 0, label: '0 — Inception' },
  { value: 1, label: '1 — Planning' },
  { value: 2, label: '2 — Execution' },
  { value: 3, label: '3 — Validation' },
  { value: 4, label: '4 — Retrospective' },
]

export function ManualProjectForm({ open, onClose, onCreate, onBack }: Props) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState<ProjectCategory>('Coding')
  const [status, setStatus] = useState<ProjectStatus>('Planning')
  const [phase, setPhase] = useState(1)
  const [steps, setSteps] = useState<{ id: string; text: string; completed?: boolean }[]>([])

  // Reset all fields each time the modal opens so stale data never carries over
  useEffect(() => {
    if (open) {
      setName('')
      setDescription('')
      setCategory('Coding')
      setStatus('Planning')
      setPhase(1)
      setSteps([])
    }
  }, [open])

  const submit = () => {
    if (!name.trim()) return
    onCreate({
      name: name.trim(),
      description: description.trim() || undefined,
      category,
      status,
      phase,
      nextSteps: steps.map((s) => s.text),
    })
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create New Project"
      width="max-w-lg"
      footer={
        <>
          <button onClick={onBack} className="btn-ghost text-sm">Back</button>
          <button onClick={onClose} className="btn-secondary text-sm">Cancel</button>
          <button onClick={submit} disabled={!name.trim()} className="btn-primary text-sm disabled:opacity-50 disabled:cursor-not-allowed">
            Create
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {/* Name */}
        <div>
          <label className="block mb-1 text-sm font-medium text-text-secondary">
            Project Name <span className="text-accent-danger">*</span>
          </label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., My Side Hustle"
            className="input-base w-full text-sm"
            autoFocus
          />
        </div>

        {/* Description */}
        <div>
          <label className="block mb-1 text-sm font-medium text-text-secondary">Description</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Brief project description (markdown supported)"
            rows={3}
            className="input-base w-full text-sm resize-none font-sans"
          />
        </div>

        {/* Category + Status (2 cols) */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block mb-1 text-sm font-medium text-text-secondary">
              Category <span className="text-accent-danger">*</span>
            </label>
            <Dropdown<ProjectCategory>
              value={category}
              options={CATEGORIES.map((c) => ({ value: c, label: c }))}
              onChange={setCategory}
            />
          </div>
          <div>
            <label className="block mb-1 text-sm font-medium text-text-secondary">
              Initial Status <span className="text-accent-danger">*</span>
            </label>
            <Dropdown<ProjectStatus>
              value={status}
              options={STATUSES.map((s) => ({ value: s, label: s }))}
              onChange={setStatus}
            />
          </div>
        </div>

        {/* Phase */}
        <div>
          <label className="block mb-1 text-sm font-medium text-text-secondary">Initial Phase</label>
          <Dropdown<number>
            value={phase}
            options={PHASES}
            onChange={setPhase}
          />
        </div>

        {/* Initial Next Steps */}
        <div>
          <label className="block mb-2 text-sm font-medium text-text-secondary">Initial Next Steps</label>
          <div className="bg-bg-base border border-border-default rounded p-2">
            <EditableList
              items={steps}
              showCheckbox
              onAdd={(text) => setSteps([...steps, { id: String(Date.now()), text, completed: false }])}
              onEdit={(id, text) => setSteps(steps.map((s) => (s.id === id ? { ...s, text } : s)))}
              onDelete={(id) => setSteps(steps.filter((s) => s.id !== id))}
              onToggle={(id) => setSteps(steps.map((s) => (s.id === id ? { ...s, completed: !s.completed } : s)))}
              placeholder="e.g., Research target market"
              emptyMessage="No initial steps yet"
            />
          </div>
        </div>
      </div>
    </Modal>
  )
}
