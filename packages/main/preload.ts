import { contextBridge, ipcRenderer } from 'electron'

export interface ElectronAPI {
  // Projects
  listProjects: () => Promise<{ ok: boolean; data?: unknown; error?: string }>
  createProject: (data: unknown) => Promise<{ ok: boolean; data?: unknown; error?: string }>
  createDiscoveredProject: (data: { path: string; name?: string }) => Promise<{ ok: boolean; data?: unknown; error?: string }>
  updateProject: (id: string, updates: unknown) => Promise<{ ok: boolean; data?: unknown; error?: string }>
  deleteProject: (id: string) => Promise<{ ok: boolean; error?: string }>
  discoverProjects: () => Promise<{ ok: boolean; data?: unknown; error?: string }>

  // Project state
  readProjectState: (projectPath: string) => Promise<{ ok: boolean; data?: unknown; error?: string }>

  // Tasks
  listTasks: () => Promise<{ ok: boolean; data?: unknown; error?: string }>
  createTask: (data: unknown) => Promise<{ ok: boolean; data?: unknown; error?: string }>
  updateTask: (id: string, updates: unknown) => Promise<{ ok: boolean; data?: unknown; error?: string }>
  deleteTask: (id: string) => Promise<{ ok: boolean; error?: string }>

  // Notes
  listNotes: (projectId: string) => Promise<{ ok: boolean; data?: unknown; error?: string }>
  createNote: (projectId: string, content: string) => Promise<{ ok: boolean; data?: unknown; error?: string }>
  updateNote: (id: string, content: string) => Promise<{ ok: boolean; data?: unknown; error?: string }>
  deleteNote: (id: string) => Promise<{ ok: boolean; error?: string }>

  // Settings
  getSettings: () => Promise<{ ok: boolean; data?: unknown; error?: string }>
  saveSettings: (settings: unknown) => Promise<{ ok: boolean; error?: string }>

  // Dialog
  openDirectoryDialog: () => Promise<{ ok: boolean; data?: string | null; error?: string }>

  // Git
  getGitLog: (projectPath: string) => Promise<{ ok: boolean; data?: unknown; error?: string }>
}

const api: ElectronAPI = {
  // Projects
  listProjects: () => ipcRenderer.invoke('projects:list'),
  createProject: (data) => ipcRenderer.invoke('projects:create', data),
  createDiscoveredProject: (data) => ipcRenderer.invoke('projects:create-discovered', data),
  updateProject: (id, updates) => ipcRenderer.invoke('projects:update', id, updates),
  deleteProject: (id) => ipcRenderer.invoke('projects:delete', id),
  discoverProjects: () => ipcRenderer.invoke('projects:discover'),

  // Project state
  readProjectState: (projectPath) => ipcRenderer.invoke('project-state:read', projectPath),

  // Tasks
  listTasks: () => ipcRenderer.invoke('tasks:list'),
  createTask: (data) => ipcRenderer.invoke('tasks:create', data),
  updateTask: (id, updates) => ipcRenderer.invoke('tasks:update', id, updates),
  deleteTask: (id) => ipcRenderer.invoke('tasks:delete', id),

  // Notes
  listNotes: (projectId) => ipcRenderer.invoke('notes:list', projectId),
  createNote: (projectId, content) => ipcRenderer.invoke('notes:create', projectId, content),
  updateNote: (id, content) => ipcRenderer.invoke('notes:update', id, content),
  deleteNote: (id) => ipcRenderer.invoke('notes:delete', id),

  // Settings
  getSettings: () => ipcRenderer.invoke('settings:get'),
  saveSettings: (settings) => ipcRenderer.invoke('settings:save', settings),

  // Dialog
  openDirectoryDialog: () => ipcRenderer.invoke('dialog:open-directory'),

  // Git
  getGitLog: (projectPath) => ipcRenderer.invoke('project:git-log', projectPath),
}

contextBridge.exposeInMainWorld('electronAPI', api)
