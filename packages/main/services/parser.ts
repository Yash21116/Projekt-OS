import fs from 'fs'
import path from 'path'

// ─── Interfaces ────────────────────────────────────────────────────────────────

export interface ParsedNextStep {
  id: string
  text: string
  completed: boolean
}

export interface ParsedSessionLog {
  id: string
  timestamp: string
  action: string    // Short label shown in timeline
  details?: string  // Structured details for expand/hover
  gateStatus?: string
  nextAction?: string
  skill?: string    // Which forge skill produced this entry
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
  context: string       // "Bootstrap", "Phase 1", etc.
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
  phaseLabel: string | null     // "Execution", "WEEK 4 (LAUNCH)", etc.
  stage: string | null
  stack: string | null
  progress: number | null
  nextSteps: ParsedNextStep[]
  nextAction: string | null     // Latest "Next Action" from most recent session entry
  sessionLogs: ParsedSessionLog[]
  openIssues: ParsedIssue[]
  decisions: ParsedDecision[]
  lastUpdated: string
  parseError?: string
  parseWarnings?: string[]
}

// ─── Status taxonomy ───────────────────────────────────────────────────────────

const STATUS_KEYWORDS = [
  'Blocked', 'Building', 'Reviewing', 'Planning', 'Deployed', 'On Hold', 'Archived',
]

const STATUS_ALIASES: Record<string, string> = {
  // Building
  'active':              'Building',
  'active tracking':     'Building',
  'in progress':         'Building',
  'in-progress':         'Building',
  'wip':                 'Building',
  'work in progress':    'Building',
  'developing':          'Building',
  'development':         'Building',
  'coding':              'Building',
  'executing':           'Building',
  'execution':           'Building',
  // Reviewing
  'review':              'Reviewing',
  'in review':           'Reviewing',
  'testing':             'Reviewing',
  'qa':                  'Reviewing',
  'audit':               'Reviewing',
  'post-build audit':    'Reviewing',
  // Planning
  'planning':            'Planning',
  'planned':             'Planning',
  'draft':               'Planning',
  'idea':                'Planning',
  'backlog':             'Planning',
  'not started':         'Planning',
  'pre-stage':           'Planning',
  // Deployed
  'complete':            'Deployed',
  'completed':           'Deployed',
  'done':                'Deployed',
  'finished':            'Deployed',
  'shipped':             'Deployed',
  'launched':            'Deployed',
  'live':                'Deployed',
  'production':          'Deployed',
  'v1 complete':         'Deployed',
  'launch':              'Deployed',
  // On Hold
  'on hold':             'On Hold',
  'on-hold':             'On Hold',
  'hold':                'On Hold',
  'paused':              'On Hold',
  'stalled':             'On Hold',
  'waiting':             'On Hold',
  // Blocked
  'blocked':             'Blocked',
  'stuck':               'Blocked',
  'conditional go':      'Blocked',
  'no-go':               'Blocked',
  // Archived
  'archived':            'Archived',
  'deprecated':          'Archived',
  'abandoned':           'Archived',
  'inactive':            'Archived',
  'cancelled':           'Archived',
  'canceled':            'Archived',
}

// ─── Text utilities ────────────────────────────────────────────────────────────

/** Strip markdown bold/italic markers, emoji, and trim. */
function stripMd(s: string): string {
  return s
    .replace(/\*+/g, '')
    .replace(/_+/g, '')
    // Strip common emoji used as status indicators
    .replace(/[✅⚠️❌🔄🚀📌🔒✏️📍]/gu, '')
    .trim()
}

/**
 * Extract a named field value from a block of text.
 * Handles: **Field**: value, Field: value, - **Field**: value
 * Stops at | (inline separator), trims result.
 */
function extractField(text: string, ...fieldNames: string[]): string | null {
  for (const name of fieldNames) {
    // Escape special regex chars in the field name
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const re = new RegExp(
      `(?:^|\\n)\\s*-?\\s*\\*{0,2}${escaped}\\*{0,2}\\s*:+\\s*([^\\n|]+)`,
      'im'
    )
    const m = text.match(re)
    if (m) {
      const val = stripMd(m[1]).trim()
      if (val && val !== '—' && val !== '-' && val !== 'N/A') return val
    }
  }
  return null
}

/** Normalize any status string to one of the 7 locked taxonomy values. */
function normalizeStatus(raw: string): string {
  const key = raw.toLowerCase().trim()
  // Strip emoji/symbols before matching
  const clean = key.replace(/[✅⚠️❌🔄🚀]/gu, '').trim()

  // Exact match (case-insensitive)
  const exact = STATUS_KEYWORDS.find((s) => s.toLowerCase() === clean)
  if (exact) return exact

  // Direct alias
  if (STATUS_ALIASES[clean]) return STATUS_ALIASES[clean]

  // Partial: alias key contained in the input
  for (const [alias, canonical] of Object.entries(STATUS_ALIASES)) {
    if (clean.includes(alias)) return canonical
  }

  // Partial: keyword contained in the input
  for (const kw of STATUS_KEYWORDS) {
    if (clean.includes(kw.toLowerCase())) return kw
  }

  return 'Planning'
}

// ─── Metadata detectors ────────────────────────────────────────────────────────

function detectStatus(text: string): string | null {
  // Try field extraction first
  const raw = extractField(text, 'Status', 'Project Status', 'Current Status', 'Mode')
  if (raw) return normalizeStatus(raw)

  // Fallback: keyword scan
  const lower = text.toLowerCase()
  for (const kw of STATUS_KEYWORDS) {
    if (lower.includes(kw.toLowerCase())) return kw
  }
  return null
}

interface PhaseResult {
  phase: number | null
  phaseLabel: string | null
}

function detectPhase(text: string): PhaseResult {
  const raw = extractField(text, 'Current Phase', 'Phase')
  if (!raw) {
    // Bare fallback — avoid matching session log "Phase N" references
    // Only match at line start with metadata context
    const m = text.match(/(?:^|\n)\s*[-*]?\s*\*{0,2}(?:current\s+)?phase\*{0,2}\s*:+\s*([^\n]+)/i)
    if (m) return parsePhaseString(stripMd(m[1]).trim())
    return { phase: null, phaseLabel: null }
  }
  return parsePhaseString(raw)
}

function parsePhaseString(raw: string): PhaseResult {
  const clean = raw.trim()

  // "3 → 4 — Post-Review" — take last number as current
  const arrowNum = clean.match(/(\d+)\s*[→>]\s*(\d+)/)
  if (arrowNum) {
    const n = parseInt(arrowNum[2], 10)
    const labelMatch = clean.match(/\d+\s*[→>]\s*\d+\s*[—\-]\s*(.+)/)
    const label = labelMatch ? labelMatch[1].replace(/\([^)]+\)/g, '').trim() : clean
    return { phase: n, phaseLabel: label }
  }

  // "WEEK 3 COMPLETE → WEEK 4 (LAUNCH)" — extract last week number
  const weekMatches = [...clean.matchAll(/week\s+(\d+)/gi)]
  if (weekMatches.length > 0) {
    const lastWeek = weekMatches[weekMatches.length - 1]
    return { phase: parseInt(lastWeek[1], 10), phaseLabel: clean }
  }

  // "2 — Execution (UI design-first build IN PROGRESS)"
  const phaseMatch = clean.match(/^(\d+)\s*(?:[—\-]\s*(.+))?$/)
  if (phaseMatch) {
    const n = parseInt(phaseMatch[1], 10)
    const labelRaw = phaseMatch[2] ?? null
    // Drop parenthetical qualifiers like "(project-os-plan)"
    const label = labelRaw ? labelRaw.replace(/\([^)]+\)/g, '').trim() : null
    return { phase: n, phaseLabel: label }
  }

  // Numeric only
  const numOnly = clean.match(/^(\d+)$/)
  if (numOnly) return { phase: parseInt(numOnly[1], 10), phaseLabel: null }

  // Non-numeric (e.g. "POST-BUILD AUDIT") — no numeric phase, keep as label
  return { phase: null, phaseLabel: clean }
}

function detectStage(text: string): string | null {
  // Try dedicated stage field
  const raw = extractField(text, 'Current Stage', 'Stage', 'Step')
  if (raw) {
    // Drop trailing " — description" suffixes that are redundant
    return stripMd(raw).replace(/\s*—.*$/, '').trim()
  }

  // Fallback: extract description from phase line (after the dash)
  // e.g. "2 — Execution (UI design-first build IN PROGRESS)" → "Execution"
  const phaseRaw = extractField(text, 'Current Phase', 'Phase')
  if (phaseRaw) {
    const after = phaseRaw.match(/\d+\s*[—\-]\s*([^(]+)/)
    if (after) return after[1].trim()
  }

  // "Mode: POST-BUILD AUDIT"
  const mode = extractField(text, 'Mode')
  if (mode) return mode

  return null
}

function detectStack(text: string): string | null {
  // Single-line stack
  const raw = extractField(text, 'Stack', 'Tech Stack')
  if (raw) return raw

  // Multi-line code block: ```\nFrontend: ...\n```
  const codeBlock = text.match(/```([^`]+)```/)
  if (codeBlock) {
    const inside = codeBlock[1].trim()
    if (inside.match(/frontend|backend|database|stack|framework/i)) {
      return inside.split('\n').map((l) => l.trim()).filter(Boolean).join(' · ')
    }
  }

  return null
}

function detectProgress(text: string): number | null {
  const raw = extractField(text, 'Overall Progress', 'Progress')
  if (!raw) return null

  const percentages = [...raw.matchAll(/(\d+)%/g)].map((m) => parseInt(m[1], 10))
  if (percentages.length === 0) return null
  if (percentages.length === 1) return Math.min(100, Math.max(0, percentages[0]))

  // Multiple values like "100% planning | 60% execution" — prefer execution label
  const execMatch = raw.match(/(\d+)%\s*execution/i)
  if (execMatch) return Math.min(100, parseInt(execMatch[1], 10))

  // Return minimum (most conservative view)
  return Math.min(...percentages.map((p) => Math.min(100, Math.max(0, p))))
}

// ─── Next steps (checkbox items) ──────────────────────────────────────────────

function parseNextSteps(lines: string[]): ParsedNextStep[] {
  const steps: ParsedNextStep[] = []
  let idx = 0
  for (const line of lines) {
    const incomplete = line.match(/^\s*-\s+\[\s+\]\s+(.+)/)
    const complete = line.match(/^\s*-\s+\[x\]\s+(.+)/i)
    if (incomplete) {
      steps.push({ id: `step-${idx++}`, text: stripMd(incomplete[1].trim()), completed: false })
    } else if (complete) {
      steps.push({ id: `step-${idx++}`, text: stripMd(complete[1].trim()), completed: true })
    }
  }
  return steps
}

// ─── Session log parsing ───────────────────────────────────────────────────────

/** Try to parse an ISO date from any string. Returns ISO string or null. */
function extractTimestamp(s: string): string | null {
  // Full datetime: "2026-05-22 15:30" or "2026-05-22T15:30"
  const dtMatch = s.match(/(\d{4}-\d{2}-\d{2})[T\s](\d{2}:\d{2})/)
  if (dtMatch) {
    const d = new Date(`${dtMatch[1]}T${dtMatch[2]}:00`)
    if (!isNaN(d.getTime())) return d.toISOString()
  }
  // Date only: "2026-05-22"
  const dMatch = s.match(/(\d{4}-\d{2}-\d{2})/)
  if (dMatch) {
    const d = new Date(dMatch[1])
    if (!isNaN(d.getTime())) return d.toISOString()
  }
  return null
}

/**
 * Parse the forge-standard h3 session log header:
 * "### 2026-05-22 15:30 | forge + ui-ux-pro-max | Phase 2 — UI BUILD"
 * Returns { timestamp, skill, label } or null if no date found.
 */
function parseForgeH3Header(header: string): { timestamp: string; skill: string; label: string } | null {
  const ts = extractTimestamp(header)
  if (!ts) return null

  const parts = header.split('|').map((p) => p.trim())

  // Part 0 = timestamp section, Part 1 = skill(s), Part 2 = phase/label
  let skill = ''
  let label = ''

  if (parts.length >= 3) {
    skill = stripMd(parts[1])
    label = stripMd(parts.slice(2).join(' | '))
  } else if (parts.length === 2) {
    // "### 2026-05-19 | project-os-plan | Phase 1 — Pre-Stage"
    skill = stripMd(parts[1])
    label = skill
  } else {
    // No pipes — whole thing is the label
    label = stripMd(header).replace(/\d{4}-\d{2}-\d{2}[T\s\d:]*/, '').trim()
  }

  return { timestamp: ts, skill, label: label || skill }
}

/**
 * Parse a body block (string of lines between headings) to extract
 * structured forge fields.
 */
function parseEntryBody(body: string): {
  action: string | undefined
  gateStatus: string | undefined
  nextAction: string | undefined
  notes: string | undefined
  builtSummary: string | undefined
} {
  const action = extractField(body, 'Action', 'Last action', 'Summary') ?? undefined
  const gateStatus = extractField(body, 'Gate Status', 'Status') ?? undefined
  const nextAction = extractField(body, 'Next Action', 'Next', 'Next action') ?? undefined
  const notes = extractField(body, 'Notes', 'Note') ?? undefined

  // "**Built**:" can be multi-line — grab first line only
  const builtMatch = body.match(/\*{0,2}built\*{0,2}\s*:+\s*([^\n]+)/i)
  const builtSummary = builtMatch ? stripMd(builtMatch[1]).trim() : undefined

  return { action, gateStatus, nextAction, notes, builtSummary }
}

function buildDetails(fields: ReturnType<typeof parseEntryBody>): string | undefined {
  const parts: string[] = []
  if (fields.action) parts.push(fields.action)
  if (fields.builtSummary) parts.push(`Built: ${fields.builtSummary}`)
  if (fields.gateStatus) parts.push(`Gate: ${stripMd(fields.gateStatus)}`)
  if (fields.nextAction) parts.push(`Next: ${fields.nextAction}`)
  if (fields.notes) parts.push(`Notes: ${fields.notes}`)
  return parts.length > 0 ? parts.join(' · ') : undefined
}

function parseSessionLogs(lines: string[]): ParsedSessionLog[] {
  const logs: ParsedSessionLog[] = []
  let idx = 0
  let i = 0

  while (i < lines.length) {
    const line = lines[i]

    // ── Format A: Forge standard "### timestamp | skill | label" ──────────────
    if (line.startsWith('### ')) {
      const header = line.replace(/^###\s+/, '').trim()
      const parsed = parseForgeH3Header(header)

      // Collect body until next heading
      const bodyLines: string[] = []
      i++
      while (i < lines.length && !lines[i].startsWith('#')) {
        bodyLines.push(lines[i])
        i++
      }
      const body = bodyLines.join('\n')
      const fields = parseEntryBody(body)

      if (parsed) {
        logs.push({
          id: `log-${idx++}`,
          timestamp: parsed.timestamp,
          action: parsed.label || parsed.skill || header,
          skill: parsed.skill || undefined,
          gateStatus: fields.gateStatus ? stripMd(fields.gateStatus) : undefined,
          nextAction: fields.nextAction,
          details: buildDetails(fields),
        })
      } else {
        // h3 with no date — still log it with fallback timestamp
        const fields2 = parseEntryBody(body)
        // Try **Timestamp**: in body
        const ts = extractField(body, 'Timestamp') ?? undefined
        const timestamp = ts ? (extractTimestamp(ts) ?? new Date().toISOString()) : new Date().toISOString()
        logs.push({
          id: `log-${idx++}`,
          timestamp,
          action: stripMd(header),
          gateStatus: fields2.gateStatus ? stripMd(fields2.gateStatus) : undefined,
          nextAction: fields2.nextAction,
          details: buildDetails(fields2),
        })
      }
      continue
    }

    // ── Format B: h2 with date "## YYYY-MM-DD | Description" ─────────────────
    if (line.startsWith('## ')) {
      const h2text = line.replace(/^##\s+/, '').trim()
      const ts = extractTimestamp(h2text)

      // Collect body
      const bodyLines: string[] = []
      i++
      while (i < lines.length && !lines[i].startsWith('#')) {
        bodyLines.push(lines[i])
        i++
      }
      const body = bodyLines.join('\n')

      if (ts) {
        // Format B: dated h2 (Instagram Crawler style)
        const labelParts = h2text.split('|').map((p) => p.trim())
        const label = labelParts.length >= 2
          ? stripMd(labelParts.slice(1).join(' | '))
          : stripMd(h2text).replace(/\d{4}-\d{2}-\d{2}[T\s\d:]*/, '').trim()

        const fields = parseEntryBody(body)
        logs.push({
          id: `log-${idx++}`,
          timestamp: ts,
          action: label || h2text,
          gateStatus: fields.gateStatus ? stripMd(fields.gateStatus) : undefined,
          nextAction: fields.nextAction,
          details: buildDetails(fields),
        })
      } else {
        // Format C: Phase/BU h2 — "## Phase 2 — BU6: Privacy & Legal"
        // or Format D: Week — "## Week 2 — COMPLETE ✅"
        const tsFromBody = extractField(body, 'Timestamp')
        const timestamp = tsFromBody
          ? (extractTimestamp(tsFromBody) ?? new Date().toISOString())
          : new Date().toISOString()

        const fields = parseEntryBody(body)

        // Check if there are inline "**Session N — YYYY-MM-DD**" entries in body (Format D)
        const sessionMatches = [...body.matchAll(/\*{1,2}Session\s+\d+\s*[—\-]\s*(\d{4}-\d{2}-\d{2})[^*]*\*{1,2}/gi)]
        if (sessionMatches.length > 0) {
          // Format D: extract each inline session as a sub-entry
          for (const sm of sessionMatches) {
            const sessionTs = extractTimestamp(sm[1])
            const fullMatch = sm[0].replace(/\*+/g, '').trim()
            const sessionLabel = fullMatch.replace(/Session\s+\d+\s*[—\-]\s*\d{4}-\d{2}-\d{2}\s*[|]?\s*/i, '').trim()
            logs.push({
              id: `log-${idx++}`,
              timestamp: sessionTs ?? timestamp,
              action: sessionLabel || fullMatch,
              details: undefined,
            })
          }
        } else if (tsFromBody || fields.action || fields.gateStatus) {
          // Format C: has structured content — log it
          logs.push({
            id: `log-${idx++}`,
            timestamp,
            action: stripMd(h2text),
            gateStatus: fields.gateStatus ? stripMd(fields.gateStatus) : undefined,
            nextAction: fields.nextAction,
            details: buildDetails(fields),
          })
        }
        // else: h2 is a pure section header with no log content — skip
      }
      continue
    }

    i++
  }

  // Sort chronologically (oldest first for timeline display)
  logs.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())

  return logs
}

// ─── ISSUES_LOG.md parser ──────────────────────────────────────────────────────

export function parseIssuesLog(filePath: string): ParsedIssue[] {
  let raw: string
  try {
    raw = fs.readFileSync(filePath, 'utf-8')
  } catch {
    return []
  }

  const issues: ParsedIssue[] = []
  let idx = 0

  // Split on issue headers: "### [N] Title" or "### Title"
  const sections = raw.split(/(?=^###\s)/m)
  for (const section of sections) {
    if (!section.startsWith('###')) continue

    const headerMatch = section.match(/^###\s+(?:\[[\w\d]+\]\s+)?(.+)/)
    if (!headerMatch) continue
    const title = stripMd(headerMatch[1].trim())

    const severityRaw = extractField(section, 'Severity') ?? 'LOW'
    const statusRaw = extractField(section, 'Status') ?? 'OPEN'
    const descRaw = extractField(section, 'Issue', 'Description', 'Impact') ?? undefined
    const locationRaw = extractField(section, 'Location') ?? undefined

    const severityMap: Record<string, ParsedIssue['severity']> = {
      critical: 'CRITICAL', major: 'MAJOR', minor: 'MINOR', low: 'LOW',
    }
    const statusMap: Record<string, ParsedIssue['status']> = {
      open: 'OPEN', resolved: 'RESOLVED', deferred: 'DEFERRED', blocked: 'BLOCKED',
    }

    const severity = severityMap[severityRaw.toLowerCase()] ?? 'LOW'
    const status = statusMap[statusRaw.toLowerCase()] ?? 'OPEN'

    issues.push({
      id: `issue-${idx++}`,
      title,
      severity,
      status,
      description: descRaw,
      location: locationRaw,
    })
  }

  return issues
}

// ─── ACTION_PLAN.md parser ─────────────────────────────────────────────────────

export function parseActionPlanTasks(filePath: string): ParsedNextStep[] {
  let raw: string
  try {
    raw = fs.readFileSync(filePath, 'utf-8')
  } catch {
    return []
  }

  // Extract only the checklist section (under "## Checklist" or similar)
  // to avoid picking up env var placeholders or code block content
  const checklistMatch = raw.match(/##\s+(?:Checklist|Tasks?|Todo|Current Tasks?)[^\n]*\n([\s\S]+?)(?=\n##\s|\n---\s*$|$)/i)
  const targetText = checklistMatch ? checklistMatch[1] : raw

  return parseNextSteps(targetText.split('\n'))
}

// ─── Main project state parser ─────────────────────────────────────────────────

export function parseProjectState(
  dirPath: string,
  filePath: string
): ParsedProjectState {
  const warnings: string[] = []
  const defaultName = path.basename(dirPath)

  let raw: string
  let lastUpdated: string
  try {
    raw = fs.readFileSync(filePath, 'utf-8')
    const stat = fs.statSync(filePath)
    lastUpdated = stat.mtime.toISOString()
  } catch (err) {
    return {
      name: defaultName, status: null, phase: null, phaseLabel: null,
      stage: null, stack: null, progress: null, nextSteps: [], nextAction: null,
      sessionLogs: [], openIssues: [], decisions: [], lastUpdated: new Date().toISOString(),
      parseError: `Failed to read file: ${String(err)}`,
    }
  }

  const lines = raw.split('\n')

  // ── Metadata scan — first 60 lines covers all known preamble formats ─────────
  const metaBlock = lines.slice(0, 60).join('\n')

  const statusVal = detectStatus(metaBlock)
  const { phase, phaseLabel } = detectPhase(metaBlock)
  const stage = detectStage(metaBlock)
  const stack = detectStack(metaBlock)
  const progress = detectProgress(metaBlock)

  // ── Project name ─────────────────────────────────────────────────────────────
  let name = defaultName

  // 1. "**Project**: Name" field (most reliable)
  const projectField = extractField(metaBlock, 'Project')
  if (projectField) {
    name = stripMd(projectField)
  } else {
    // 2. H1 variants: "# PROJECT_STATE.md", "# PROJECT STATE — Name", "# Name — Project State Log"
    for (const line of lines.slice(0, 15)) {
      const h1 = line.match(/^#\s+(.+)/)
      if (h1) {
        const h1text = stripMd(h1[1])
        // Skip generic titles
        if (/^project.state/i.test(h1text)) break
        // "PROJECT STATE — Name" or "Name — Project State Log"
        const dashSplit = h1text.match(/^project\s+state\s*[—\-]\s*(.+)/i)
        if (dashSplit) { name = dashSplit[1].trim(); break }
        const reverseDash = h1text.match(/^(.+?)\s*[—\-]\s*project\s+state/i)
        if (reverseDash) { name = reverseDash[1].trim(); break }
        // Plain h1 title
        name = h1text
        break
      }
    }
  }

  // ── Parse content ─────────────────────────────────────────────────────────────
  const nextSteps = parseNextSteps(lines)
  const sessionLogs = parseSessionLogs(lines)

  // ── Next action from latest session entry ─────────────────────────────────────
  const nextAction = sessionLogs.length > 0
    ? (sessionLogs[sessionLogs.length - 1].nextAction ?? null)
    : null

  if (!statusVal) warnings.push('Could not detect project status')

  return {
    name,
    status: statusVal,
    phase,
    phaseLabel,
    stage,
    stack,
    progress,
    nextSteps,
    nextAction,
    sessionLogs,
    openIssues: [],  // Populated by readForgeEcosystem
    decisions: [],   // Populated by readForgeEcosystem
    lastUpdated,
    parseWarnings: warnings.length > 0 ? warnings : undefined,
  }
}

// ─── Multi-line field extractor ────────────────────────────────────────────────
// Like extractField but captures continuation lines until the next **Field**: marker.

function extractMultilineField(text: string, ...fieldNames: string[]): string | null {
  for (const name of fieldNames) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const pattern = new RegExp(`\\*{0,2}${escaped}\\*{0,2}\\s*:\\s*(.*)`, 'im')
    const match = text.match(pattern)
    if (!match) continue

    const firstLine = match[1].trim()
    const afterIdx = text.indexOf(match[0]) + match[0].length
    const rest = text.slice(afterIdx)

    // Collect continuation lines until next **Field**: or --- separator
    const nextFieldIdx = rest.search(/\n\*{1,2}[A-Za-z][^:*\n]*\*{0,2}\s*:/m)
    const chunk = nextFieldIdx >= 0 ? rest.slice(0, nextFieldIdx) : rest

    const extraLines = chunk
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('---'))

    const parts = [firstLine, ...extraLines].filter(Boolean)
    if (parts.length === 0) continue
    return stripMd(parts.join('\n'))
  }
  return null
}

// ─── DECISIONS.md parser ───────────────────────────────────────────────────────
// Handles the format: ### YYYY-MM-DD | Context | Title\n **Field**: value...

export function parseDecisionsLog(filePath: string): ParsedDecision[] {
  let raw: string
  try {
    raw = fs.readFileSync(filePath, 'utf-8')
  } catch {
    return []
  }

  const decisions: ParsedDecision[] = []
  const lines = raw.split('\n')

  // Collect all ### header sections
  const sections: { header: string; startLine: number }[] = []
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].startsWith('### ')) {
      sections.push({ header: lines[i].slice(4).trim(), startLine: i })
    }
  }

  for (let si = 0; si < sections.length; si++) {
    const { header, startLine } = sections[si]
    const endLine = si + 1 < sections.length ? sections[si + 1].startLine : lines.length
    const body = lines.slice(startLine + 1, endLine).join('\n')

    // Header: "2026-05-22 | Bootstrap | Stack Selection"
    const parts = header.split('|').map((p) => p.trim())
    if (parts.length < 2) continue

    const date = parts[0]
    const context = parts.length >= 3 ? parts[1] : ''
    const title = stripMd(parts.length >= 3 ? parts[2] : parts[1])

    const decision = extractMultilineField(body, 'Decision') ?? ''
    if (!decision) continue   // Skip non-decision h3 sections

    const category = extractField(body, 'Category')
    const rationale = extractMultilineField(body, 'Rationale')
    const alternatives = extractMultilineField(body, 'Alternatives Considered', 'Alternatives')
    const impact = extractMultilineField(body, 'Impact')
    const statusField = extractField(body, 'Status') ?? ''
    const locked = statusField.toUpperCase().includes('LOCKED')

    decisions.push({
      id: `dec-${date}-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 20)}`,
      date,
      context,
      title,
      category: category ? stripMd(category) : undefined,
      decision,
      rationale: rationale ?? undefined,
      alternatives: alternatives ?? undefined,
      impact: impact ?? undefined,
      locked,
    })
  }

  return decisions
}

// ─── Forge ecosystem reader ────────────────────────────────────────────────────
// Reads PROJECT_STATE.md + satellites (ISSUES_LOG, ACTION_PLAN) in one pass.

export function readForgeEcosystem(dirPath: string): ParsedProjectState | null {
  const stateFile = findProjectStateFile(dirPath)
  if (!stateFile) return null

  const state = parseProjectState(dirPath, stateFile)

  // ── ISSUES_LOG.md ───────────────────────────────────────────────────────────
  const issuesPath = path.join(dirPath, '.dev-notes', 'claudecode', 'ISSUES_LOG.md')
  if (fs.existsSync(issuesPath)) {
    state.openIssues = parseIssuesLog(issuesPath).filter((i) => i.status === 'OPEN' || i.status === 'BLOCKED')
  }

  // ── ACTION_PLAN.md — supplement next steps if state has none ───────────────
  if (state.nextSteps.length === 0) {
    const actionPath = path.join(dirPath, '.dev-notes', 'claudecode', 'ACTION_PLAN.md')
    if (fs.existsSync(actionPath)) {
      const planTasks = parseActionPlanTasks(actionPath)
      // Only include incomplete tasks
      state.nextSteps = planTasks.filter((t) => !t.completed).slice(0, 10)
    }
  }

  // ── DECISIONS.md ─────────────────────────────────────────────────────────────
  const decisionCandidates = [
    path.join(dirPath, '.dev-notes', 'DECISIONS.md'),
    path.join(dirPath, 'DECISIONS.md'),
  ]
  for (const dp of decisionCandidates) {
    if (fs.existsSync(dp)) {
      state.decisions = parseDecisionsLog(dp)
      break
    }
  }

  return state
}

// ─── File discovery ────────────────────────────────────────────────────────────

export function findProjectStateFile(dirPath: string): string | null {
  const candidates = [
    path.join(dirPath, '.dev-notes', 'PROJECT_STATE.md'),
    path.join(dirPath, 'PROJECT_STATE.md'),
    path.join(dirPath, '.dev-notes', 'project_state.md'),
    path.join(dirPath, 'project_state.md'),
    path.join(dirPath, '.dev-notes', 'PROJECT_OS.md'),
    path.join(dirPath, 'PROJECT_OS.md'),
  ]
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate
  }
  return null
}
