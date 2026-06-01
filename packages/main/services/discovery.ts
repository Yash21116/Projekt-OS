import fs from 'fs'
import path from 'path'
import crypto from 'crypto'
import { findProjectStateFile, parseProjectState } from './parser.js'

export interface DiscoveredProject {
  id: string
  name: string
  source: 'discovered'
  path: string
  status: string
  phase: number
  stage: string | undefined
  lastUpdated: string
  dateAdded: string
  isActive: boolean
  description?: string
  category?: string
  /** User-set deployed override — preserved across refreshes */
  deployed?: boolean
}

function generateId(seed: string): string {
  return 'disc-' + crypto.createHash('md5').update(seed).digest('hex').slice(0, 8)
}

function scanDirectory(dirPath: string, depth: number): string[] {
  if (depth < 0) return []
  const dirs: string[] = []
  try {
    const entries = fs.readdirSync(dirPath, { withFileTypes: true })
    for (const entry of entries) {
      if (!entry.isDirectory()) continue
      // Skip hidden dirs and common noise directories
      if (entry.name.startsWith('.') || entry.name === 'node_modules' || entry.name === '__pycache__') continue
      const full = path.join(dirPath, entry.name)
      dirs.push(full)
      if (depth > 0) {
        dirs.push(...scanDirectory(full, depth - 1))
      }
    }
  } catch {
    // Permission errors, skip silently
  }
  return dirs
}

export function discoverProjects(
  watchDirs: string[],
  existingProjects: DiscoveredProject[]
): DiscoveredProject[] {
  // Build a map of existing discovered projects by path so we preserve dateAdded
  const existingByPath = new Map<string, DiscoveredProject>()
  for (const p of existingProjects) {
    existingByPath.set(p.path, p)
  }

  const results: DiscoveredProject[] = []

  for (const watchDir of watchDirs) {
    if (!fs.existsSync(watchDir)) continue

    // Include the watchDir itself, plus scan 2 levels deep
    const candidateDirs = [watchDir, ...scanDirectory(watchDir, 1)]

    for (const dirPath of candidateDirs) {
      const stateFile = findProjectStateFile(dirPath)
      if (!stateFile) continue

      const parsed = parseProjectState(dirPath, stateFile)
      const id = generateId(dirPath)
      const existing = existingByPath.get(dirPath)

      const STATUS_VALID = ['Blocked', 'Building', 'Reviewing', 'Planning', 'Deployed', 'On Hold', 'Archived']
      const status = parsed.status && STATUS_VALID.includes(parsed.status)
        ? (parsed.status as DiscoveredProject['status'])
        : 'Planning'

      results.push({
        id: existing?.id ?? id,
        name: parsed.name,
        source: 'discovered',
        path: dirPath,
        status,
        phase: parsed.phase ?? 0,
        stage: parsed.stage ?? undefined,
        lastUpdated: parsed.lastUpdated,
        dateAdded: existing?.dateAdded ?? new Date().toISOString(),
        isActive: true,
        // Preserve user-set overrides across refreshes
        deployed: existing?.deployed,
      })
    }
  }

  return results
}
