// Core entity types — match /schema/entities.json

export type ProjectStatus =
  | 'Blocked'
  | 'Building'
  | 'Reviewing'
  | 'Planning'
  | 'Deployed'
  | 'On Hold'
  | 'Archived'

export type ProjectSource = 'discovered' | 'manual'

export type ProjectCategory =
  | 'Coding'
  | 'Learning'
  | 'Business'
  | 'Personal'
  | 'Research'
  | 'Other'

export type TaskStatus = 'Pending' | 'In Progress' | 'Completed'
export type TaskPriority = 'Low' | 'Medium' | 'High'

/** Persisted step — stored on the Project entity for manual projects */
export interface ProjectStepData {
  id: string
  text: string
  completed: boolean
  order: number
}

/** Persisted decision — stored on the Project entity for manual projects */
export interface ProjectDecisionData {
  id: string
  title: string
  decision: string
  rationale?: string
  alternatives?: string
  locked: boolean
}

export interface Project {
  id: string
  name: string
  source: ProjectSource
  path?: string
  description?: string
  category?: ProjectCategory
  status: ProjectStatus
  phase: number
  stage?: string
  lastUpdated: string
  dateAdded: string
  isActive: boolean
  /** Manually marked as deployed (overrides forge-parsed status for display) */
  deployed?: boolean
  /** Persisted next steps (manual projects) */
  stepData?: ProjectStepData[]
  /** Persisted decisions (manual projects) */
  decisionData?: ProjectDecisionData[]
}

export interface NextStep {
  id: string
  projectId: string
  text: string
  order: number
  completed: boolean
  createdAt: string
}

export interface Decision {
  id: string
  projectId: string
  title: string
  decision: string
  rationale?: string
  alternatives?: string
  locked: boolean
  createdAt: string
  updatedAt: string
}

export interface TimelineEntry {
  id: string
  projectId: string
  timestamp: string
  action: string
  details?: string
  gateStatus?: 'PASSED' | 'BLOCKED' | 'IN REVIEW'
  createdAt: string
}

export interface Task {
  id: string
  title: string
  description?: string
  deadline?: string
  status: TaskStatus
  projectId?: string
  priority?: TaskPriority
  createdAt: string
  updatedAt: string
}

export interface Note {
  id: string
  projectId: string
  content: string
  createdAt: string
  updatedAt: string
}

export interface ProjectState {
  projectId: string
  phase: number
  stage?: string
  nextSteps?: string[]
  lastGateStatus?: string
  decisions?: Decision[]
  sessionLogs?: TimelineEntry[]
  lastParsed: string
  parseError?: string
  parseWarnings?: string[]
}

// View enums (for app navigation)
export type View = 'overview' | 'detail' | 'tasks' | 'settings' | 'onboarding'

export type DetailTab = 'state' | 'decisions' | 'timeline' | 'notes' | 'tasks' | 'git'
