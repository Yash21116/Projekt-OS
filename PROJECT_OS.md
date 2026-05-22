# PROJECT OS: MPCC Dashboard
**Created**: 2026-05-22 | **Stack**: Electron + React + TypeScript | **Phase**: 0 — Inception

## Quick Start
This project uses PROJECT OS — a structured development lifecycle system.
Every agent working on this project should:
1. Read `/.dev-notes/PROJECT_STATE.md` first — it tells you where things stand
2. Check `/.dev-notes/DECISIONS.md` for locked architectural decisions
3. Never modify past entries in PROJECT_STATE.md — append only
4. Keep /docs/ for public-facing content only

## What This Project Is
**MPCC Dashboard** — A desktop application that unifies project tracking across multiple parallel projects. Auto-discovers projects, reads project_state.md files, displays status/phases/next steps, and allows persistent notes. Solves the problem of manual context-switching and scattered project state.

## Vision
A one-stop solution where solo founders and small teams can:
- See all projects at a glance (grid/card view)
- Understand current phase and next 3 steps for each project
- Add/edit project-specific notes (persisted locally)
- Filter, search, and sort projects
- Never manually check project_state.md files again

## Phase Tracker
| Phase | Name | Status |
|-------|------|--------|
| 0 | Inception & Bootstrap | ✅ Complete |
| 1 | Planning (Stages 1–5) | 🔄 Next |
| 2 | Execution (Build Units) | ⏳ Pending |
| 3 | Validation & Review | ⏳ Pending |
| 4 | Retrospective & Evolution | ⏳ Pending |

**Current Phase**: 1 — Planning  
**Current Stage**: Stage 1 — Problem Definition  
**Next Action**: Run `@project-os plan` to begin structured planning

## Master Index
- **Phase tracker & session log**: `/.dev-notes/PROJECT_STATE.md`
- **Architectural decisions**: `/.dev-notes/DECISIONS.md`
- **Planning documents**: `/.dev-notes/` (PRD, schema, validation, design)
- **HTML previews (printable)**: `/.dev-notes/previews/`
- **Data schema**: `/schema/entities.json`
- **Build specs**: `/build-units/`
- **Public docs**: `/docs/`
- **Source code**: `/packages/`
  - `/packages/main/` — Electron main process (file I/O, window management)
  - `/packages/renderer/` — React UI (dashboard, components)

## Tech Stack
- **Frontend**: React 18 + TypeScript + Tailwind CSS
- **Desktop**: Electron (builds to EXE on Windows, DMG on Mac)
- **Backend**: Node.js (Electron main process for filesystem I/O)
- **Build Tool**: Vite (fast dev server + bundling)
- **Storage**: Local filesystem (.notes.json per project)

## Success Criteria
1. Loads all project_state.md files within 2 seconds
2. Dashboard renders with zero lag when scrolling/filtering
3. Notes persist across app restarts
4. Add/edit notes in <1 second response time
5. Works on Windows desktop (MVP scope)

## Locked Decisions
None yet. Decisions will be logged in `/.dev-notes/DECISIONS.md` as planning progresses.

## MVP Scope (2–3 coding sessions)
- [ ] Auto-discovery of projects from user-specified directories
- [ ] Parse and read project_state.md files
- [ ] Display dashboard with status cards
- [ ] Filter/search/sort functionality
- [ ] Notes system with local persistence
- [ ] Styling and polish for desktop
- [ ] Build EXE and test on Windows
