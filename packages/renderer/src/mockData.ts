// Mock data for design-first UI. Replace with IPC calls in Phase 3.

import type { Project, Task, Note, Decision, TimelineEntry, NextStep } from './types'

export const mockProjects: Project[] = [
  {
    id: 'p1',
    name: 'MPCC Dashboard',
    source: 'discovered',
    path: 'C:\\Users\\Yash\\Documents\\Claude\\Projects\\mpcc-dashboard',
    status: 'Building',
    phase: 1,
    stage: 'Stage 4B — UI/UX Design',
    lastUpdated: new Date(Date.now() - 1 * 60 * 60 * 1000).toISOString(),
    dateAdded: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    isActive: true,
  },
  {
    id: 'p2',
    name: 'Project Alpha',
    source: 'discovered',
    path: 'C:\\Users\\Yash\\Documents\\Claude\\Projects\\project-alpha',
    status: 'Blocked',
    phase: 2,
    stage: 'Stage 4 — Auth flow',
    lastUpdated: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
    dateAdded: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString(),
    isActive: true,
  },
  {
    id: 'p3',
    name: 'My Side Hustle',
    source: 'manual',
    description: 'Building a SaaS for X. Goal: $5k MRR by end of year.',
    category: 'Business',
    status: 'Planning',
    phase: 1,
    stage: 'Market Research',
    lastUpdated: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    dateAdded: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
    isActive: true,
  },
  {
    id: 'p4',
    name: 'Mobile App',
    source: 'discovered',
    path: 'C:\\Users\\Yash\\Documents\\Claude\\Projects\\mobile-app',
    status: 'Building',
    phase: 2,
    stage: 'Stage 7 — Onboarding',
    lastUpdated: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
    dateAdded: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
    isActive: true,
  },
  {
    id: 'p5',
    name: 'API Refactor',
    source: 'discovered',
    path: 'C:\\Users\\Yash\\Documents\\Claude\\Projects\\api-refactor',
    status: 'Reviewing',
    phase: 3,
    stage: 'Stage 2 — Performance audit',
    lastUpdated: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
    dateAdded: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString(),
    isActive: true,
  },
  {
    id: 'p6',
    name: 'Marketing Site v2',
    source: 'discovered',
    path: 'C:\\Users\\Yash\\Documents\\Claude\\Projects\\marketing-v2',
    status: 'Planning',
    phase: 1,
    stage: 'Stage 1 — Problem Definition',
    lastUpdated: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
    dateAdded: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
    isActive: true,
  },
  {
    id: 'p7',
    name: 'Landing Page',
    source: 'discovered',
    path: 'C:\\Users\\Yash\\Documents\\Claude\\Projects\\landing',
    status: 'Deployed',
    phase: 4,
    stage: 'Live in production',
    lastUpdated: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(),
    dateAdded: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString(),
    isActive: true,
  },
  {
    id: 'p8',
    name: 'Learn Rust',
    source: 'manual',
    description: 'Personal learning goal — finish Rust book, build 3 small projects.',
    category: 'Learning',
    status: 'On Hold',
    phase: 0,
    stage: 'Chapter 3 paused',
    lastUpdated: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000).toISOString(),
    dateAdded: new Date(Date.now() - 45 * 24 * 60 * 60 * 1000).toISOString(),
    isActive: true,
  },
]

export const mockNextSteps: Record<string, NextStep[]> = {
  p1: [
    { id: 'ns1', projectId: 'p1', text: 'Finish UI wireframes', order: 0, completed: true, createdAt: '' },
    { id: 'ns2', projectId: 'p1', text: 'Stage 5 validation', order: 1, completed: false, createdAt: '' },
    { id: 'ns3', projectId: 'p1', text: 'Build first UI unit', order: 2, completed: false, createdAt: '' },
  ],
  p2: [
    { id: 'ns4', projectId: 'p2', text: 'Resolve auth flow blocker', order: 0, completed: false, createdAt: '' },
    { id: 'ns5', projectId: 'p2', text: 'Decide DB schema', order: 1, completed: false, createdAt: '' },
  ],
  p3: [
    { id: 'ns6', projectId: 'p3', text: 'Research target market', order: 0, completed: true, createdAt: '' },
    { id: 'ns7', projectId: 'p3', text: 'Interview 5 potential users', order: 1, completed: false, createdAt: '' },
    { id: 'ns8', projectId: 'p3', text: 'Draft pricing model', order: 2, completed: false, createdAt: '' },
    { id: 'ns9', projectId: 'p3', text: 'Build landing page', order: 3, completed: false, createdAt: '' },
  ],
  p4: [
    { id: 'ns10', projectId: 'p4', text: 'User auth flow', order: 0, completed: false, createdAt: '' },
    { id: 'ns11', projectId: 'p4', text: 'Onboarding flow', order: 1, completed: false, createdAt: '' },
    { id: 'ns12', projectId: 'p4', text: 'Settings screen', order: 2, completed: false, createdAt: '' },
  ],
}

export const mockTasks: Task[] = [
  { id: 't1', title: 'Finish Stage 4B wireframes', description: 'Need to draft all 6 screens before...', deadline: new Date(Date.now() + 6 * 60 * 60 * 1000).toISOString(), status: 'Pending', projectId: 'p1', priority: 'High', createdAt: '', updatedAt: '' },
  { id: 't2', title: 'Test Electron build on Windows', deadline: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(), status: 'Pending', projectId: 'p1', priority: 'Medium', createdAt: '', updatedAt: '' },
  { id: 't3', title: 'Update README', status: 'Completed', projectId: 'p7', priority: 'Low', createdAt: '', updatedAt: '' },
  { id: 't4', title: 'Code review for auth flow', deadline: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000).toISOString(), status: 'Pending', projectId: 'p2', priority: 'Medium', createdAt: '', updatedAt: '' },
  { id: 't5', title: 'Research animation libraries', status: 'Pending', priority: 'Low', createdAt: '', updatedAt: '' },
  { id: 't6', title: 'Interview user #3', deadline: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(), status: 'In Progress', projectId: 'p3', priority: 'High', createdAt: '', updatedAt: '' },
]

export const mockNotes: Record<string, Note[]> = {
  p1: [
    { id: 'n1', projectId: 'p1', content: 'Refactor IPC layer\n\nThe current preload.ts is too thin. Need to add type safety with shared interface definitions.', createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(), updatedAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString() },
    { id: 'n2', projectId: 'p1', content: 'Consider adding keyboard shortcut for "Add Project" - Cmd+N feels right.', createdAt: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString(), updatedAt: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString() },
    { id: 'n3', projectId: 'p1', content: 'Test file watcher behavior when project_state.md is rapidly edited.', createdAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(), updatedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString() },
  ],
  p3: [
    { id: 'n4', projectId: 'p3', content: 'Talked to John from Acme — confirmed pain point about scattered tools.', createdAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(), updatedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString() },
  ],
}

export const mockDecisions: Record<string, Decision[]> = {
  p1: [
    { id: 'd1', projectId: 'p1', title: 'Stack Selection', decision: 'Use Electron + React + TypeScript', rationale: 'Desktop EXE for local filesystem access', locked: true, createdAt: '', updatedAt: '' },
    { id: 'd2', projectId: 'p1', title: 'Storage Strategy', decision: 'Local JSON files (no database)', rationale: 'MVP scope, scales later', locked: true, createdAt: '', updatedAt: '' },
  ],
  p3: [
    { id: 'd3', projectId: 'p3', title: 'Pricing Model', decision: 'Freemium with $10/mo Pro tier', rationale: 'Lower barrier to entry, upsell on advanced features', alternatives: 'Pure paid, free with ads', locked: true, createdAt: '', updatedAt: '' },
    { id: 'd4', projectId: 'p3', title: 'Target Market', decision: 'Solo founders & indie hackers', rationale: 'Aligns with my network and own pain point', locked: false, createdAt: '', updatedAt: '' },
  ],
}

export const mockTimeline: Record<string, TimelineEntry[]> = {
  p1: [
    { id: 'tl1', projectId: 'p1', timestamp: new Date(Date.now() - 5 * 60 * 1000).toISOString(), action: 'Stage 4B in progress', createdAt: '' },
    { id: 'tl2', projectId: 'p1', timestamp: new Date(Date.now() - 1 * 60 * 60 * 1000).toISOString(), action: 'Stage 4A complete (module decomposition)', gateStatus: 'PASSED', createdAt: '' },
    { id: 'tl3', projectId: 'p1', timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(), action: 'Phase 1 — Stage 3 → Stage 4A', createdAt: '' },
  ],
  p3: [
    { id: 'tl4', projectId: 'p3', timestamp: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString(), action: 'Market research complete', details: 'Talked to 8 founders, validated pain point', gateStatus: 'PASSED', createdAt: '' },
    { id: 'tl5', projectId: 'p3', timestamp: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(), action: 'Started Stage 1 (Problem Definition)', createdAt: '' },
    { id: 'tl6', projectId: 'p3', timestamp: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(), action: 'Decision: Pricing model freemium', gateStatus: 'PASSED', createdAt: '' },
  ],
}
