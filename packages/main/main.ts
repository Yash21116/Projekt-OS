import { app, BrowserWindow, ipcMain, dialog } from 'electron'
import { execFile } from 'child_process'
import path from 'path'
import crypto from 'crypto'
import { readJSON, writeJSON } from './services/storage.js'
import { discoverProjects, DiscoveredProject } from './services/discovery.js'
import { findProjectStateFile, parseProjectState, readForgeEcosystem } from './services/parser.js'

// ─── Dev detection ────────────────────────────────────────────────────────────
const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged

// ─── Types ────────────────────────────────────────────────────────────────────
interface ManualProject {
  id: string
  name: string
  source: 'manual'
  description?: string
  category?: string
  status: string
  phase: number
  stage?: string
  lastUpdated: string
  dateAdded: string
  isActive: boolean
  path?: string
  deployed?: boolean
  stepData?: Array<{ id: string; text: string; completed: boolean; order: number }>
  decisionData?: Array<{ id: string; title: string; decision: string; rationale?: string; alternatives?: string; locked: boolean }>
}

type Project = ManualProject | DiscoveredProject

interface Task {
  id: string
  title: string
  description?: string
  deadline?: string
  status: string
  projectId?: string
  priority?: string
  createdAt: string
  updatedAt: string
}

interface Note {
  id: string
  projectId: string
  content: string
  createdAt: string
  updatedAt: string
}

interface Settings {
  watchDirs: string[]
  theme: string
}

// ─── Storage helpers ──────────────────────────────────────────────────────────
const DEFAULTS = {
  manualProjects: [] as ManualProject[],
  discoveredProjects: [] as DiscoveredProject[],
  tasks: [] as Task[],
  notes: [] as Note[],
  settings: { watchDirs: [], theme: 'dark' } as Settings,
}

function generateId(): string {
  return crypto.randomUUID()
}

function now(): string {
  return new Date().toISOString()
}

const VALID_STATUSES = ['Blocked', 'Building', 'Reviewing', 'Planning', 'Deployed', 'On Hold', 'Archived']

const STATUS_ALIASES: Record<string, string> = {
  'active': 'Building', 'in progress': 'Building', 'in-progress': 'Building',
  'wip': 'Building', 'work in progress': 'Building', 'developing': 'Building',
  'development': 'Building', 'coding': 'Building', 'executing': 'Building',
  'review': 'Reviewing', 'in review': 'Reviewing', 'testing': 'Reviewing', 'qa': 'Reviewing',
  'planning': 'Planning', 'planned': 'Planning', 'draft': 'Planning',
  'idea': 'Planning', 'backlog': 'Planning', 'not started': 'Planning',
  'complete': 'Deployed', 'completed': 'Deployed', 'done': 'Deployed',
  'finished': 'Deployed', 'shipped': 'Deployed', 'launched': 'Deployed',
  'live': 'Deployed', 'production': 'Deployed',
  'on hold': 'On Hold', 'on-hold': 'On Hold', 'hold': 'On Hold',
  'paused': 'On Hold', 'stalled': 'On Hold', 'waiting': 'On Hold',
  'blocked': 'Blocked', 'stuck': 'Blocked',
  'archived': 'Archived', 'deprecated': 'Archived', 'abandoned': 'Archived',
  'inactive': 'Archived', 'cancelled': 'Archived', 'canceled': 'Archived',
}

function normalizeStatus(raw: string | undefined): string {
  if (!raw) return 'Planning'
  const key = raw.toLowerCase().trim()
  if (VALID_STATUSES.map((s) => s.toLowerCase()).includes(key)) {
    return VALID_STATUSES.find((s) => s.toLowerCase() === key)!
  }
  if (STATUS_ALIASES[key]) return STATUS_ALIASES[key]
  for (const [alias, canonical] of Object.entries(STATUS_ALIASES)) {
    if (key.includes(alias)) return canonical
  }
  return 'Planning'
}

function getAllProjects(): Project[] {
  const manual = readJSON<ManualProject[]>('projects-manual.json', DEFAULTS.manualProjects)
  const discovered = readJSON<DiscoveredProject[]>('projects-discovered.json', DEFAULTS.discoveredProjects)
  // Normalize any stale/raw status strings before sending to renderer
  const normalizedManual = manual.map((p) => ({ ...p, status: normalizeStatus(p.status) }))
  const normalizedDiscovered = discovered.map((p) => ({ ...p, status: normalizeStatus(p.status) }))
  return [...normalizedManual, ...normalizedDiscovered]
}

// ─── Window ───────────────────────────────────────────────────────────────────
let mainWindow: BrowserWindow | null = null

const createWindow = () => {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 800,
    minHeight: 600,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
    },
  })

  const startUrl = isDev
    ? (process.env.VITE_DEV_URL ?? 'http://localhost:5173')
    : `file://${path.join(__dirname, '../renderer/index.html')}`

  mainWindow.loadURL(startUrl)

  if (isDev) {
    mainWindow.webContents.openDevTools()
  }

  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

app.on('ready', createWindow)

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

app.on('activate', () => {
  if (mainWindow === null) {
    createWindow()
  }
})

// ─── IPC: Projects ────────────────────────────────────────────────────────────
ipcMain.handle('projects:list', async () => {
  try {
    return { ok: true, data: getAllProjects() }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
})

ipcMain.handle('projects:create', async (_event, data: Omit<ManualProject, 'id' | 'createdAt' | 'updatedAt'> & { nextSteps?: string[] }) => {
  try {
    const projects = readJSON<ManualProject[]>('projects-manual.json', DEFAULTS.manualProjects)
    const newProject: ManualProject = {
      id: generateId(),
      name: data.name,
      source: 'manual',
      description: data.description,
      category: data.category,
      status: data.status ?? 'Planning',
      phase: data.phase ?? 0,
      stage: data.stage,
      lastUpdated: now(),
      dateAdded: now(),
      isActive: true,
      // Convert initial next steps from the creation form into persisted stepData
      stepData: (data.nextSteps ?? []).map((text, i) => ({
        id: `step-init-${i}-${Date.now()}`,
        text,
        completed: false,
        order: i,
      })),
    }
    projects.push(newProject)
    writeJSON('projects-manual.json', projects)
    return { ok: true, data: newProject }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
})

ipcMain.handle('projects:create-discovered', async (_event, data: { path: string; name?: string }) => {
  try {
    const discoveredList = readJSON<DiscoveredProject[]>('projects-discovered.json', DEFAULTS.discoveredProjects)
    // Check if already tracked
    const existing = discoveredList.find((p) => p.path === data.path)
    if (existing) return { ok: true, data: existing }

    let name = data.name ?? data.path.split(/[\\/]/).pop() ?? 'Untitled'
    let status = 'Planning'
    let phase = 0
    let stage: string | undefined

    const ecosystemData = readForgeEcosystem(data.path)
    if (ecosystemData) {
      name = data.name ?? ecosystemData.name
      status = ecosystemData.status ?? 'Planning'
      phase = ecosystemData.phase ?? 0
      // Prefer explicit stage; fall back to phaseLabel
      stage = ecosystemData.stage ?? ecosystemData.phaseLabel ?? undefined
    }

    const newProject: DiscoveredProject = {
      id: generateId(),
      name,
      source: 'discovered',
      path: data.path,
      status,
      phase,
      stage,
      lastUpdated: now(),
      dateAdded: now(),
      isActive: true,
    }
    discoveredList.push(newProject)
    writeJSON('projects-discovered.json', discoveredList)
    return { ok: true, data: newProject }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
})

ipcMain.handle('projects:update', async (_event, id: string, updates: Record<string, unknown>) => {
  try {
    // Try manual first
    const manual = readJSON<ManualProject[]>('projects-manual.json', DEFAULTS.manualProjects)
    const manualIdx = manual.findIndex((p) => p.id === id)
    if (manualIdx !== -1) {
      manual[manualIdx] = { ...manual[manualIdx], ...(updates as Partial<ManualProject>), lastUpdated: now() }
      writeJSON('projects-manual.json', manual)
      return { ok: true, data: manual[manualIdx] }
    }
    // Try discovered
    const discovered = readJSON<DiscoveredProject[]>('projects-discovered.json', DEFAULTS.discoveredProjects)
    const discIdx = discovered.findIndex((p) => p.id === id)
    if (discIdx !== -1) {
      discovered[discIdx] = { ...discovered[discIdx], ...(updates as Partial<DiscoveredProject>), lastUpdated: now() }
      writeJSON('projects-discovered.json', discovered)
      return { ok: true, data: discovered[discIdx] }
    }
    return { ok: false, error: 'Project not found' }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
})

ipcMain.handle('projects:delete', async (_event, id: string) => {
  try {
    const manual = readJSON<ManualProject[]>('projects-manual.json', DEFAULTS.manualProjects)
    const filteredManual = manual.filter((p) => p.id !== id)
    if (filteredManual.length !== manual.length) {
      writeJSON('projects-manual.json', filteredManual)
      return { ok: true }
    }
    const discovered = readJSON<DiscoveredProject[]>('projects-discovered.json', DEFAULTS.discoveredProjects)
    const filteredDisc = discovered.filter((p) => p.id !== id)
    if (filteredDisc.length !== discovered.length) {
      writeJSON('projects-discovered.json', filteredDisc)
      return { ok: true }
    }
    return { ok: false, error: 'Project not found' }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
})

ipcMain.handle('projects:discover', async () => {
  try {
    const settings = readJSON<Settings>('settings.json', DEFAULTS.settings)
    const existing = readJSON<DiscoveredProject[]>('projects-discovered.json', DEFAULTS.discoveredProjects)
    const discovered = discoverProjects(settings.watchDirs, existing)

    // Preserve projects that were manually added via UI ("Add Discovered Project")
    // and are NOT under any watched directory — the scan can't find them so they'd be lost.
    const discoveredPaths = new Set(discovered.map((p) => p.path))
    const preserved = existing.filter(
      (p) =>
        !discoveredPaths.has(p.path) &&
        !settings.watchDirs.some((dir) => p.path.startsWith(dir))
    )
    const merged = [...preserved, ...discovered]

    writeJSON('projects-discovered.json', merged)
    const manual = readJSON<ManualProject[]>('projects-manual.json', DEFAULTS.manualProjects)
    return { ok: true, data: [...manual, ...merged] }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
})

// ─── IPC: Project State ───────────────────────────────────────────────────────
ipcMain.handle('project-state:read', async (_event, projectPath: string) => {
  try {
    // readForgeEcosystem reads PROJECT_STATE.md + ISSUES_LOG + ACTION_PLAN in one pass
    const parsed = readForgeEcosystem(projectPath)
    if (!parsed) {
      return { ok: false, error: 'No PROJECT_STATE.md found at path' }
    }
    return { ok: true, data: parsed }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
})

// ─── IPC: Tasks ───────────────────────────────────────────────────────────────
ipcMain.handle('tasks:list', async () => {
  try {
    const tasks = readJSON<Task[]>('tasks.json', DEFAULTS.tasks)
    return { ok: true, data: tasks }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
})

ipcMain.handle('tasks:create', async (_event, data: Omit<Task, 'id' | 'createdAt' | 'updatedAt'>) => {
  try {
    const tasks = readJSON<Task[]>('tasks.json', DEFAULTS.tasks)
    const newTask: Task = {
      id: generateId(),
      title: data.title,
      description: data.description,
      deadline: data.deadline,
      status: data.status ?? 'Pending',
      projectId: data.projectId,
      priority: data.priority,
      createdAt: now(),
      updatedAt: now(),
    }
    tasks.push(newTask)
    writeJSON('tasks.json', tasks)
    return { ok: true, data: newTask }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
})

ipcMain.handle('tasks:update', async (_event, id: string, updates: Partial<Task>) => {
  try {
    const tasks = readJSON<Task[]>('tasks.json', DEFAULTS.tasks)
    const idx = tasks.findIndex((t) => t.id === id)
    if (idx === -1) return { ok: false, error: 'Task not found' }
    tasks[idx] = { ...tasks[idx], ...updates, updatedAt: now() }
    writeJSON('tasks.json', tasks)
    return { ok: true, data: tasks[idx] }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
})

ipcMain.handle('tasks:delete', async (_event, id: string) => {
  try {
    const tasks = readJSON<Task[]>('tasks.json', DEFAULTS.tasks)
    const filtered = tasks.filter((t) => t.id !== id)
    writeJSON('tasks.json', filtered)
    return { ok: true }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
})

// ─── IPC: Notes ───────────────────────────────────────────────────────────────
ipcMain.handle('notes:list', async (_event, projectId: string) => {
  try {
    const notes = readJSON<Note[]>('notes.json', DEFAULTS.notes)
    return { ok: true, data: notes.filter((n) => n.projectId === projectId) }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
})

ipcMain.handle('notes:create', async (_event, projectId: string, content: string) => {
  try {
    const notes = readJSON<Note[]>('notes.json', DEFAULTS.notes)
    const newNote: Note = {
      id: generateId(),
      projectId,
      content,
      createdAt: now(),
      updatedAt: now(),
    }
    notes.push(newNote)
    writeJSON('notes.json', notes)
    return { ok: true, data: newNote }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
})

ipcMain.handle('notes:update', async (_event, id: string, content: string) => {
  try {
    const notes = readJSON<Note[]>('notes.json', DEFAULTS.notes)
    const idx = notes.findIndex((n) => n.id === id)
    if (idx === -1) return { ok: false, error: 'Note not found' }
    notes[idx] = { ...notes[idx], content, updatedAt: now() }
    writeJSON('notes.json', notes)
    return { ok: true, data: notes[idx] }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
})

ipcMain.handle('notes:delete', async (_event, id: string) => {
  try {
    const notes = readJSON<Note[]>('notes.json', DEFAULTS.notes)
    const filtered = notes.filter((n) => n.id !== id)
    writeJSON('notes.json', filtered)
    return { ok: true }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
})

// ─── IPC: Settings ────────────────────────────────────────────────────────────
ipcMain.handle('settings:get', async () => {
  try {
    const settings = readJSON<Settings>('settings.json', DEFAULTS.settings)
    return { ok: true, data: settings }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
})

ipcMain.handle('settings:save', async (_event, settings: Settings) => {
  try {
    writeJSON('settings.json', settings)
    return { ok: true }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
})

// ─── IPC: Git Log ────────────────────────────────────────────────────────────
function execGitAsync(args: string[], cwd: string): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile('git', args, { cwd, timeout: 8000 }, (err: Error | null, stdout: string) => {
      if (err) reject(err)
      else resolve(stdout)
    })
  })
}

interface GitCommit {
  hash: string
  fullHash: string
  subject: string
  body?: string
  timestamp: string
  author: string
  branches: string[]
  currentBranch: string | null
}

// Unique marker that won't appear in commit messages
const COMMIT_MARKER = '__MPCC_COMMIT_START__'
const FIELD_SEP = '||GSEP||'

ipcMain.handle('project:git-log', async (_event, projectPath: string) => {
  // Step 1 — verify it's a git repo
  try {
    await execGitAsync(['rev-parse', '--git-dir'], projectPath)
  } catch {
    return { ok: true, data: { isGitRepo: false, commits: [] } }
  }

  // Step 2 — fetch log including body (%b) by using a block-per-commit format
  try {
    // Format: each commit starts with MARKER, then field line, then body lines until next MARKER
    const output = await execGitAsync([
      'log',
      `--format=${COMMIT_MARKER}%n%H${FIELD_SEP}%D${FIELD_SEP}%s${FIELD_SEP}%ai${FIELD_SEP}%an%n%b`,
      '--max-count=100',
    ], projectPath)

    // Normalize line endings — Windows git may return \r\n
    const normalized = output.replace(/\r\n/g, '\n').replace(/\r/g, '\n')

    // Split into per-commit blocks on the marker
    const blocks = normalized.split(`${COMMIT_MARKER}\n`).filter(b => b.trim())

    const commits: GitCommit[] = blocks.map(block => {
      const firstNewline = block.indexOf('\n')
      const firstLine = firstNewline >= 0 ? block.substring(0, firstNewline) : block
      const bodyRaw = firstNewline >= 0 ? block.substring(firstNewline + 1).trim() : ''

      const parts = firstLine.split(FIELD_SEP)
      const fullHash = (parts[0] ?? '').trim()
      const decoration = (parts[1] ?? '').trim()
      const subject = (parts[2] ?? '').trim()
      const timestamp = (parts[3] ?? '').trim()
      const author = (parts[4] ?? '').trim()

      // Extract HEAD branch and all ref names
      const headMatch = decoration.match(/HEAD -> ([^,]+)/)
      const currentBranch = headMatch ? headMatch[1].trim() : null
      const branches = decoration.split(',')
        .map(d => d.trim())
        .map(d => d.startsWith('HEAD -> ') ? d.slice('HEAD -> '.length) : d)
        .filter(d => d.length > 0 && d !== 'HEAD' && !d.startsWith('tag:'))

      return {
        hash: fullHash.slice(0, 8), fullHash, subject,
        body: bodyRaw || undefined,
        timestamp, author, branches, currentBranch,
      }
    })

    return { ok: true, data: { isGitRepo: true, commits } }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
})

// ─── IPC: Dialog ─────────────────────────────────────────────────────────────
ipcMain.handle('dialog:open-directory', async () => {
  try {
    if (!mainWindow) return { ok: false, error: 'No window available' }
    const result = await dialog.showOpenDialog(mainWindow, {
      properties: ['openDirectory'],
      title: 'Select Project Directory',
    })
    if (result.canceled || result.filePaths.length === 0) {
      return { ok: true, data: null }
    }
    return { ok: true, data: result.filePaths[0] }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
})
