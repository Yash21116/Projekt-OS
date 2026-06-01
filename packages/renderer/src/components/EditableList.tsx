import { useState } from 'react'
import { GripVertical, Edit2, X, Plus, Check } from 'lucide-react'

export interface EditableListItem {
  id: string
  text: string
  completed?: boolean
}

interface Props {
  items: EditableListItem[]
  onAdd?: (text: string) => void
  onEdit?: (id: string, text: string) => void
  onDelete?: (id: string) => void
  onToggle?: (id: string) => void
  onReorder?: (from: number, to: number) => void
  showCheckbox?: boolean
  placeholder?: string
  emptyMessage?: string
}

export function EditableList({
  items,
  onAdd,
  onEdit,
  onDelete,
  onToggle,
  showCheckbox = false,
  placeholder = 'Add new item...',
  emptyMessage = 'No items yet',
}: Props) {
  const [addingNew, setAddingNew] = useState(false)
  const [newText, setNewText] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editText, setEditText] = useState('')

  const submitNew = () => {
    if (newText.trim() && onAdd) {
      onAdd(newText.trim())
      setNewText('')
      setAddingNew(false)
    }
  }

  const submitEdit = (id: string) => {
    if (editText.trim() && onEdit) {
      onEdit(id, editText.trim())
    }
    setEditingId(null)
    setEditText('')
  }

  return (
    <div className="space-y-1">
      {items.length === 0 && !addingNew && (
        <p className="text-sm text-text-muted italic py-2">{emptyMessage}</p>
      )}

      {items.map((item) => {
        const isEditing = editingId === item.id
        return (
          <div
            key={item.id}
            className="group flex items-center gap-2 px-2 py-1.5 rounded hover:bg-bg-surface-2 transition"
          >
            <GripVertical size={14} className="text-text-disabled opacity-0 group-hover:opacity-100 cursor-grab" />
            {showCheckbox && (
              <button
                onClick={() => onToggle?.(item.id)}
                className={`w-4 h-4 rounded border flex items-center justify-center transition cursor-pointer ${
                  item.completed
                    ? 'bg-accent-primary border-accent-primary'
                    : 'border-border-strong hover:border-accent-primary'
                }`}
              >
                {item.completed && <Check size={11} className="text-white" strokeWidth={3} />}
              </button>
            )}
            {isEditing ? (
              <input
                autoFocus
                value={editText}
                onChange={(e) => setEditText(e.target.value)}
                onBlur={() => submitEdit(item.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') submitEdit(item.id)
                  if (e.key === 'Escape') { setEditingId(null); setEditText('') }
                }}
                className="input-base flex-1 text-sm py-1"
              />
            ) : (
              <span
                className={`flex-1 text-sm ${item.completed ? 'line-through text-text-muted' : 'text-text-secondary'}`}
              >
                {item.text}
              </span>
            )}
            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition">
              {onEdit && !isEditing && (
                <button
                  onClick={() => { setEditingId(item.id); setEditText(item.text) }}
                  className="p-1 text-text-muted hover:text-accent-bridge rounded cursor-pointer"
                  title="Edit"
                >
                  <Edit2 size={12} />
                </button>
              )}
              {onDelete && (
                <button
                  onClick={() => onDelete(item.id)}
                  className="p-1 text-text-muted hover:text-accent-danger rounded cursor-pointer"
                  title="Delete"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>
        )
      })}

      {addingNew ? (
        <div className="flex items-center gap-2 px-2 py-1.5">
          {showCheckbox && <div className="w-4 h-4" />}
          <input
            autoFocus
            value={newText}
            onChange={(e) => setNewText(e.target.value)}
            onBlur={submitNew}
            onKeyDown={(e) => {
              if (e.key === 'Enter') submitNew()
              if (e.key === 'Escape') { setAddingNew(false); setNewText('') }
            }}
            placeholder={placeholder}
            className="input-base flex-1 text-sm py-1"
          />
        </div>
      ) : (
        onAdd && (
          <button
            onClick={() => setAddingNew(true)}
            className="flex items-center gap-1.5 text-xs text-text-muted hover:text-accent-bridge transition px-2 py-1.5 cursor-pointer"
          >
            <Plus size={12} />
            Add new
          </button>
        )
      )}
    </div>
  )
}
