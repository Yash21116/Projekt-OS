# Data Flows — MPCC Dashboard
**Date**: 2026-05-22 | **Status**: ✅ LOCKED

---

## Flow 1: Add Project
```
User: provides directory path
  ↓
Renderer: validates path
  ↓ (IPC: addProject)
Main Process: scans path for project_state.md
  ↓
Main Process: parses file → creates Project + ProjectState
  ↓
Main Process: writes to local JSON storage (~/.mpcc/projects.json)
  ↓
Main Process: starts file watcher on path
  ↓ (IPC: projectAdded)
Renderer: displays project on Overview Dashboard
```

## Flow 2: Overview Auto-Update
```
Trigger: app open OR file watcher detects project_state.md change
  ↓
Main Process: reads changed project_state.md
  ↓
Main Process: parses → updates ProjectState snapshot
  ↓
Main Process: diffs against previous snapshot (calc "what changed")
  ↓ (IPC: projectStateChanged)
Renderer: re-sorts projects by status priority
  ↓
Renderer: shows change indicator on affected project card
```

## Flow 3: Project Detail View
```
User: clicks project card
  ↓ (IPC: getProjectDetail)
Main Process: loads full ProjectState + all Notes + all Tasks for projectId
  ↓
Main Process: compiles timeline from sessionLogs
  ↓ (returns ProjectDetailPayload)
Renderer: displays detail view (state, decisions, logs, notes, tasks, timeline)
```

## Flow 4: Create/Edit Task
```
User: fills task form (title, deadline, projectId, status)
  ↓
Renderer: validates (title required, deadline format)
  ↓ (IPC: saveTask)
Main Process: validates projectId exists if provided
  ↓
Main Process: persists to ~/.mpcc/tasks.json
  ↓ (IPC: taskSaved)
Renderer: refreshes task list with new/updated task
```

## Flow 5: Add/Edit Note
```
User: opens note editor for a project
  ↓
Renderer: shows markdown editor
  ↓ (IPC: saveNote)
Main Process: validates projectId exists
  ↓
Main Process: persists to ~/.mpcc/notes.json
  ↓ (IPC: noteSaved)
Renderer: updates Project Detail view
```

---

## Storage Strategy
All data persists as JSON files in `~/.mpcc/`:
- `projects.json` — array of Project entities
- `tasks.json` — array of Task entities
- `notes.json` — array of Note entities
- `state-cache/` — folder of ProjectState snapshots (one per project)

## IPC Channels
| Channel | Direction | Payload | Purpose |
|---|---|---|---|
| `addProject` | Renderer → Main | `{ path: string }` | Add new project |
| `removeProject` | Renderer → Main | `{ projectId: string }` | Stop tracking project |
| `projectAdded` | Main → Renderer | `Project` | Notify of new project |
| `projectStateChanged` | Main → Renderer | `{ projectId, newState, diff }` | Notify of state change |
| `getProjectDetail` | Renderer → Main | `{ projectId: string }` | Get full project data |
| `saveTask` | Renderer → Main | `Task` | Persist task |
| `saveNote` | Renderer → Main | `Note` | Persist note |
| `getAllProjects` | Renderer → Main | none | Load all on startup |
