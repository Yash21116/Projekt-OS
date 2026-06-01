import fs from 'fs'
import path from 'path'
import { app } from 'electron'

function getUserDataPath(): string {
  return app.getPath('userData')
}

function resolveFilePath(filename: string): string {
  return path.join(getUserDataPath(), filename)
}

export function readJSON<T>(filename: string, defaultValue: T): T {
  const filePath = resolveFilePath(filename)
  try {
    if (!fs.existsSync(filePath)) {
      return defaultValue
    }
    const raw = fs.readFileSync(filePath, 'utf-8')
    return JSON.parse(raw) as T
  } catch {
    return defaultValue
  }
}

export function writeJSON<T>(filename: string, data: T): void {
  const filePath = resolveFilePath(filename)
  const dir = path.dirname(filePath)
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true })
  }
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8')
}
