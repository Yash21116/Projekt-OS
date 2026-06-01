/**
 * Typed IPC client for the renderer process.
 * - In Electron: routes through window.electronAPI (real persistence).
 * - In Browser (dev preview): persists to localStorage so changes survive reload.
 *   Initial load seeds from mockData if localStorage is empty.
 */

import type { Project, Task, Note, ProjectCategory, ProjectStatus, TaskStatus, TaskPriority } from '../types.ts'
import {
  mockProjects,
  mockTasks,
  mockNotes,
} from '../mockData.ts'

// ─── Electron guard ────────────────────────────────────────────────────────────
export function isElectron(): boolean {
  return typeof window !== 'undefined' && typeof (window as unknown as { electronAPI?: unknown }).electronAPI !== 'undefined'
}

function getAPI() {
  return (window as unknown as { electronAPI: ElectronAPI }).electronAPI
}

// ─── localStorage helpers (browser-mode persistence) ──────────────────────────
const LS_KEYS = {
  projects: 'mpcc.projects',
  tasks: 'mpcc.tasks',
  notes: 'mpcc.notes',
  settings: 'mpcc.settings',
} as const

function lsRead<T>(key: string, seed: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (raw === null) {
      localStorage.setItem(key, JSON.stringify(seed))
      return seed
    }
    return JSON.parse(raw) as T
  } catch {
    return seed
  }
}

function lsWrite<T>(key: string, data: T): void {
  try { localStorage.setItem(key, JSON.stringify(data)) } catch { /* ignore quota */ }
}

function genId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

// ─── Settings types ───────────────────────────────────────────────────────────
export interface AppSettings {
  watchDirs: string[]
  theme: string
}

// ─── ParsedProjectState ───────────────────────────────────────────────────────
export interface ParsedNextStep { id: string; text: string; completed: boolean }
export interface ParsedSessionLog {
  id: string
  timestamp: string
  action: string
  details?: string
  gateStatus?: string
  nextAction?: string
  skill?: string
}
export interface ParsedIssue {
  id: string
  title: string
  severity: 'CRITICAL' | 'MAJOR' | 'MINOR' | 'LOW'
  status: 'OPEN' | 'RESOLVED' | 'DEFERRED' | 'BLOCKED'
  description?: string
  location?: string
}
export interface ParsedDecision {
  id: string
  date: string
  context: string
  title: string
  category?: string
  decision: string
  rationale?: string
  alternatives?: string
  impact?: string
  locked: boolean
}
export interface ParsedProjectState {
  name: string
  status: string | null
  phase: number | null
  phaseLabel: string | null
  stage: string | null
  stack: string | null
  progress: number | null
  nextSteps: ParsedNextStep[]
  nextAction: string | null
  sessionLogs: ParsedSessionLog[]
  openIssues: ParsedIssue[]
  decisions: ParsedDecision[]
  lastUpdated: string
  parseError?: string
  parseWarnings?: string[]
}

// ─── Git types ────────────────────────────────────────────────────────────────
export interface GitCommit {
  hash: string
  fullHash: string
  subject: string
  body?: string
  timestamp: string
  author: string
  branches: string[]
  currentBranch: string | null
}

export interface GitLogResult {
  isGitRepo: boolean
  commits: GitCommit[]
}

// ─── Electron API interface ───────────────────────────────────────────────────
interface ElectronAPI {
  listProjects: () => Promise<{ ok: boolean; data?: unknown; error?: string }>
  createProject: (data: unknown) => Promise<{ ok: boolean; data?: unknown; error?: string }>
  createDiscoveredProject: (data: { path: string; name?: string }) => Promise<{ ok: boolean; data?: unknown; error?: string }>
  updateProject: (id: string, updates: unknown) => Promise<{ ok: boolean; data?: unknown; error?: string }>
  deleteProject: (id: string) => Promise<{ ok: boolean; error?: string }>
  discoverProjects: () => Promise<{ ok: boolean; data?: unknown; error?: string }>
  readProjectState: (projectPath: string) => Promise<{ ok: boolean; data?: unknown; error?: string }>
  listTasks: () => Promise<{ ok: boolean; data?: unknown; error?: string }>
  createTask: (data: unknown) => Promise<{ ok: boolean; data?: unknown; error?: string }>
  updateTask: (id: string, updates: unknown) => Promise<{ ok: boolean; data?: unknown; error?: string }>
  deleteTask: (id: string) => Promise<{ ok: boolean; error?: string }>
  listNotes: (projectId: string) => Promise<{ ok: boolean; data?: unknown; error?: string }>
  createNote: (projectId: string, content: string) => Promise<{ ok: boolean; data?: unknown; error?: string }>
  updateNote: (id: string, content: string) => Promise<{ ok: boolean; data?: unknown; error?: string }>
  deleteNote: (id: string) => Promise<{ ok: boolean; error?: string }>
  getSettings: () => Promise<{ ok: boolean; data?: unknown; error?: string }>
  saveSettings: (settings: unknown) => Promise<{ ok: boolean; error?: string }>
  openDirectoryDialog: () => Promise<{ ok: boolean; data?: string | null; error?: string }>

  // Git
  getGitLog: (projectPath: string) => Promise<{ ok: boolean; data?: unknown; error?: string }>
}

function unwrap<T>(result: { ok: boolean; data?: unknown; error?: string }, fallback: T): T {
  if (result.ok && result.data !== undefined) return result.data as T
  if (!result.ok) console.warn('[IPC] Error:', result.error)
  return fallback
}

// ─── Projects ─────────────────────────────────────────────────────────────────
export async function getProjects(): Promise<Project[]> {
  if (!isElectron()) return lsRead(LS_KEYS.projects, mockProjects)
  const result = await getAPI().listProjects()
  return unwrap<Project[]>(result, mockProjects)
}

export async function createProject(data: {
  name: string; description?: string; category?: ProjectCategory
  status: ProjectStatus; phase: number; stage?: string; nextSteps?: string[]
}): Promise<Project | null> {
  const p: Project = {
    id: genId('p'),
    name: data.name,
    source: 'manual',
    description: data.description,
    category: data.category,
    status: data.status,
    phase: data.phase,
    stage: data.stage,
    lastUpdated: new Date().toISOString(),
    dateAdded: new Date().toISOString(),
    isActive: true,
    stepData: (data.nextSteps ?? []).map((text, i) => ({
      id: `step-init-${i}-${Date.now()}`,
      text,
      completed: false,
      order: i,
    })),
  }
  if (!isElectron()) {
    const list = lsRead<Project[]>(LS_KEYS.projects, mockProjects)
    lsWrite(LS_KEYS.projects, [...list, p])
    return p
  }
  const result = await getAPI().createProject(data)
  return unwrap<Project | null>(result, p)
}

export async function createDiscoveredProject(path: string, name?: string): Promise<Project | null> {
  const p: Project = {
    id: genId('p'),
    name: name ?? path.split(/[\\\/]/).pop() ?? 'Untitled',
    source: 'discovered',
    path,
    status: 'Planning',
    phase: 0,
    stage: 'Just added',
    lastUpdated: new Date().toISOString(),
    dateAdded: new Date().toISOString(),
    isActive: true,
  }
  if (!isElectron()) {
    const list = lsRead<Project[]>(LS_KEYS.projects, mockProjects)
    lsWrite(LS_KEYS.projects, [...list, p])
    return p
  }
  const result = await getAPI().createDiscoveredProject({ path, name })
  return unwrap<Project | null>(result, p)
}

export async function updateProject(id: string, updates: Partial<Project>): Promise<Project | null> {
  if (!isElectron()) {
    const list = lsRead<Project[]>(LS_KEYS.projects, mockProjects)
    const idx = list.findIndex((p) => p.id === id)
    if (idx === -1) return null
    const updated: Project = { ...list[idx], ...updates, lastUpdated: new Date().toISOString() }
    list[idx] = updated
    lsWrite(LS_KEYS.projects, list)
    return updated
  }
  const result = await getAPI().updateProject(id, updates)
  return unwrap<Project | null>(result, null)
}

export async function deleteProject(id: string): Promise<boolean> {
  if (!isElectron()) {
    const list = lsRead<Project[]>(LS_KEYS.projects, mockProjects)
    lsWrite(LS_KEYS.projects, list.filter((p) => p.id !== id))
    return true
  }
  const result = await getAPI().deleteProject(id)
  return result.ok
}

export async function discoverProjects(): Promise<Project[]> {
  if (!isElectron()) return lsRead(LS_KEYS.projects, mockProjects)
  const result = await getAPI().discoverProjects()
  return unwrap<Project[]>(result, mockProjects)
}

// ─── Project State ────────────────────────────────────────────────────────────
export async function getProjectState(projectPath: string): Promise<ParsedProjectState | null> {
  if (!isElectron()) return null
  const result = await getAPI().readProjectState(projectPath)
  return unwrap<ParsedProjectState | null>(result, null)
}

// ─── Tasks ────────────────────────────────────────────────────────────────────
export async function getTasks(): Promise<Task[]> {
  if (!isElectron()) return lsRead(LS_KEYS.tasks, mockTasks)
  const result = await getAPI().listTasks()
  return unwrap<Task[]>(result, mockTasks)
}

export async function createTask(data: {
  title: string; description?: string; deadline?: string
  status?: TaskStatus; projectId?: string; priority?: TaskPriority
}): Promise<Task | null> {
  const t: Task = {
    id: genId('t'),
    title: data.title,
    description: data.description,
    deadline: data.deadline,
    status: data.status ?? 'Pending',
    projectId: data.projectId,
    priority: data.priority,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }
  if (!isElectron()) {
    const list = lsRead<Task[]>(LS_KEYS.tasks, mockTasks)
    lsWrite(LS_KEYS.tasks, [...list, t])
    return t
  }
  const result = await getAPI().createTask(data)
  return unwrap<Task | null>(result, t)
}

export async function updateTask(id: string, updates: Partial<Task>): Promise<Task | null> {
  if (!isElectron()) {
    const list = lsRead<Task[]>(LS_KEYS.tasks, mockTasks)
    const idx = list.findIndex((t) => t.id === id)
    if (idx === -1) return null
    const updated: Task = { ...list[idx], ...updates, updatedAt: new Date().toISOString() }
    list[idx] = updated
    lsWrite(LS_KEYS.tasks, list)
    return updated
  }
  const result = await getAPI().updateTask(id, updates)
  return unwrap<Task | null>(result, null)
}

export async function deleteTask(id: string): Promise<boolean> {
  if (!isElectron()) {
    const list = lsRead<Task[]>(LS_KEYS.tasks, mockTasks)
    lsWrite(LS_KEYS.tasks, list.filter((t) => t.id !== id))
    return true
  }
  const result = await getAPI().deleteTask(id)
  return result.ok
}

// ─── Notes ────────────────────────────────────────────────────────────────────
type NotesStore = Record<string, Note[]>

export async function getNotes(projectId: string): Promise<Note[]> {
  if (!isElectron()) {
    const store = lsRead<NotesStore>(LS_KEYS.notes, mockNotes)
    return store[projectId] ?? []
  }
  const result = await getAPI().listNotes(projectId)
  return unwrap<Note[]>(result, mockNotes[projectId] ?? [])
}

export async function createNote(projectId: string, content: string): Promise<Note | null> {
  const n: Note = {
    id: genId('n'),
    projectId,
    content,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }
  if (!isElectron()) {
    const store = lsRead<NotesStore>(LS_KEYS.notes, mockNotes)
    store[projectId] = [n, ...(store[projectId] ?? [])]
    lsWrite(LS_KEYS.notes, store)
    return n
  }
  const result = await getAPI().createNote(projectId, content)
  return unwrap<Note | null>(result, n)
}

export async function updateNote(id: string, content: string): Promise<Note | null> {
  if (!isElectron()) {
    const store = lsRead<NotesStore>(LS_KEYS.notes, mockNotes)
    let updated: Note | null = null
    for (const pid of Object.keys(store)) {
      const idx = store[pid].findIndex((n) => n.id === id)
      if (idx !== -1) {
        updated = { ...store[pid][idx], content, updatedAt: new Date().toISOString() }
        store[pid][idx] = updated
        break
      }
    }
    lsWrite(LS_KEYS.notes, store)
    return updated
  }
  const result = await getAPI().updateNote(id, content)
  return unwrap<Note | null>(result, null)
}

export async function deleteNote(id: string): Promise<boolean> {
  if (!isElectron()) {
    const store = lsRead<NotesStore>(LS_KEYS.notes, mockNotes)
    for (const pid of Object.keys(store)) {
      store[pid] = store[pid].filter((n) => n.id !== id)
    }
    lsWrite(LS_KEYS.notes, store)
    return true
  }
  const result = await getAPI().deleteNote(id)
  return result.ok
}

// ─── Settings ─────────────────────────────────────────────────────────────────
export async function getSettings(): Promise<AppSettings> {
  const defaults: AppSettings = { watchDirs: [], theme: 'dark' }
  if (!isElectron()) return lsRead(LS_KEYS.settings, defaults)
  const result = await getAPI().getSettings()
  return unwrap<AppSettings>(result, defaults)
}

export async function saveSettings(settings: AppSettings): Promise<boolean> {
  if (!isElectron()) {
    lsWrite(LS_KEYS.settings, settings)
    return true
  }
  const result = await getAPI().saveSettings(settings)
  return result.ok
}

// ─── Git ──────────────────────────────────────────────────────────────────────
export async function getGitLog(projectPath: string): Promise<GitLogResult> {
  const empty: GitLogResult = { isGitRepo: false, commits: [] }
  if (!isElectron()) return empty
  const result = await getAPI().getGitLog(projectPath)
  return unwrap<GitLogResult>(result, empty)
}

// ─── Dialog ───────────────────────────────────────────────────────────────────
/**
 * Opens a directory picker.
 * - Electron: native OS folder picker (returns full absolute path)
 * - Browser (Chromium): File System Access API showDirectoryPicker (returns folder name only — security limitation)
 * - Browser (fallback): returns null so caller can show manual text input
 */
export async function openDirectoryDialog(): Promise<string | null> {
  // Electron path — native picker
  if (isElectron()) {
    const result = await getAPI().openDirectoryDialog()
    return unwrap<string | null>(result, null)
  }

  // Browser path — File System Access API (Chromium-based browsers)
  const w = window as unknown as { showDirectoryPicker?: () => Promise<{ name: string }> }
  if (typeof w.showDirectoryPicker === 'function') {
    try {
      const handle = await w.showDirectoryPicker()
      // Browser cannot return full path for security; return name as a "path-like" identifier
      return handle.name
    } catch (err) {
      // User cancelled or denied
      if ((err as Error).name === 'AbortError') return null
      console.warn('[ipc] showDirectoryPicker failed:', err)
      return null
    }
  }

  // No picker available — caller should fall back to manual input
  return null
}

/** Returns true if a real picker is available in the current environment. */
export function hasDirectoryPicker(): boolean {
  if (isElectron()) return true
  return typeof (window as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker === 'function'
}

// ─── Reset (utility — for debugging browser cache) ────────────────────────────
export function resetLocalStorage(): void {
  if (isElectron()) return
  Object.values(LS_KEYS).forEach((k) => localStorage.removeItem(k))
}
