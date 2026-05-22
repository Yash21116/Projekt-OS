import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('electronAPI', {
  // File I/O methods will be added during planning
  // Example: getProjects, getProjectState, saveNotes, etc.
})
