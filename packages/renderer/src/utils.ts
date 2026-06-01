import type { ProjectStatus } from './types'

/** Hex colors matching each status — used for inline gradients (e.g. deployed overlay bar) */
export const STATUS_COLORS: Record<ProjectStatus, string> = {
  Blocked:   '#ef4444',
  Building:  '#3b82f6',
  Reviewing: '#f59e0b',
  Planning:  '#8b5cf6',
  Deployed:  '#22c55e',
  'On Hold': '#6b7280',
  Archived:  '#374151',
}

export const STATUS_PRIORITY: Record<ProjectStatus, number> = {
  Blocked: 0,
  Building: 1,
  Reviewing: 2,
  Planning: 3,
  Deployed: 4,
  'On Hold': 5,
  Archived: 6,
}

export const STATUS_CLASSES: Record<ProjectStatus, { bg: string; text: string; border: string }> = {
  Blocked: { bg: 'bg-status-blocked-bg', text: 'text-status-blocked-text', border: 'bg-status-blocked-border' },
  Building: { bg: 'bg-status-building-bg', text: 'text-status-building-text', border: 'bg-status-building-border' },
  Reviewing: { bg: 'bg-status-reviewing-bg', text: 'text-status-reviewing-text', border: 'bg-status-reviewing-border' },
  Planning: { bg: 'bg-status-planning-bg', text: 'text-status-planning-text', border: 'bg-status-planning-border' },
  Deployed: { bg: 'bg-status-deployed-bg', text: 'text-status-deployed-text', border: 'bg-status-deployed-border' },
  'On Hold': { bg: 'bg-status-onhold-bg', text: 'text-status-onhold-text', border: 'bg-status-onhold-border' },
  Archived: { bg: 'bg-status-archived-bg', text: 'text-status-archived-text', border: 'bg-status-archived-border' },
}

export const CATEGORY_CLASSES: Record<string, string> = {
  Coding: 'bg-blue-500/20 text-blue-300 border border-blue-500/30',
  Learning: 'bg-purple-500/20 text-purple-300 border border-purple-500/30',
  Business: 'bg-green-500/20 text-green-300 border border-green-500/30',
  Personal: 'bg-pink-500/20 text-pink-300 border border-pink-500/30',
  Research: 'bg-amber-500/20 text-amber-300 border border-amber-500/30',
  Other: 'bg-gray-500/20 text-gray-300 border border-gray-500/30',
}

export function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const m = Math.floor(diff / 60000)
  const h = Math.floor(diff / 3600000)
  const d = Math.floor(diff / 86400000)
  if (m < 1) return 'just now'
  if (m < 60) return `${m}m ago`
  if (h < 24) return `${h}h ago`
  if (d < 7) return `${d}d ago`
  if (d < 30) return `${Math.floor(d / 7)}w ago`
  return `${Math.floor(d / 30)}mo ago`
}

export function daysSince(iso: string): number {
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86400000)
}

export function isStalled(iso: string): boolean {
  return daysSince(iso) >= 7
}

export function formatPhase(phase: number): string {
  const names = ['Inception', 'Planning', 'Execution', 'Validation', 'Retrospective']
  return `Phase ${phase} — ${names[phase] ?? 'Unknown'}`
}

export function changedSince(iso: string, sinceMs: number): boolean {
  return Date.now() - new Date(iso).getTime() < sinceMs
}

export function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

export function fullDate(iso: string): string {
  return new Date(iso).toLocaleString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export function timeOnly(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })
}
