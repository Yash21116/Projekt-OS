# MPCC Dashboard

**Multi-Project Command Center** — A desktop app for developers who run 5+ parallel projects and are tired of losing context when switching between them.

Reads your forge `PROJECT_STATE.md` files directly from disk, aggregates all project state into one dashboard, and gives you a timeline of decisions, git commits, and session logs without touching a single file.

---

## What it does

- **Auto-discovers projects** — point it at a directory and it finds every project with a `PROJECT_STATE.md` file
- **Overview at a glance** — all projects sorted by status priority (Blocked first, then Building, Reviewing, Planning, etc.)
- **Per-project detail** — state, decisions log, forge session timeline, notes, tasks, and git commit history in one view
- **Git commit timeline** — live git log with branch chips, expandable commit bodies, grouped by date
- **Persistent manual projects** — create projects without a forge setup; steps, decisions, and deployed status all save to disk
- **Weekly summary** — how many projects advanced, blocked, or in active build this week

---

## How Forge Log Tracking Works

The app reads your forge ecosystem files directly from `PROJECT_STATE.md`, `DECISIONS.md`, `ACTION_PLAN.md`, and git history:

**PROJECT_STATE.md parsing**:
- Extracts phase, status, stage, and "last updated" timestamp
- Reads SESSION LOG entries (timestamped skill invocations + notes)
- Identifies stalled projects (7+ days since last update)

**DECISIONS.md parsing**:
- Extracts decision category, decision text, rationale, alternatives, impact, and status
- Shows locked decisions (for compliance auditing)

**ACTION_PLAN.md parsing**:
- Reads next immediate action per project

**Git commit history**:
- Fetches live git log via IPC (Windows-safe `execFile` with `\r\n` normalization)
- Parses commits with branch decoration, short hash, subject, and body
- Groups by date, shows commit descriptions in expandable cards
- Color-coded branch chips: indigo (HEAD), cyan (origin/*), green (local)

**Data synchronization**:
- All reads are file-based (no API calls)
- Manual projects (steps, decisions, deployed status) saved to `%APPDATA%/mpcc-dashboard/projects-manual.json`
- Auto-discovered projects: deployed flag preserved across refreshes
- Changes auto-persist on every update via IPC

---

## Requirements

- **Node.js** 18 or later (`node --version`)
- **Git** (for the git log tab — must be on `PATH`)
- **Windows** (primary target; macOS/Linux untested but likely works)

---

## Installation

### Development (recommended — hot reload)

```bash
# 1. Clone or download the repo
git clone <repo-url>
cd mpcc-dashboard

# 2. Install dependencies
npm install

# 3. Start in dev mode (Vite + TypeScript watch + Electron all together)
npm run dev
```

The app opens automatically. Vite serves the renderer on `http://127.0.0.1:5173`, TypeScript watches the main process, and Electron loads on top. All three restart on file changes.

### Production build (Windows installer)

**Option A: Build yourself**
```bash
# Build renderer + compile main process + package with electron-builder
npm run build
```

Output: `dist/` folder + NSIS installer at `dist/MPCC Dashboard Setup x.x.x.exe`.

**Option B: Download pre-built installer**
Go to [GitHub Releases](../../releases) and download the latest `.exe` installer. Just run it — no build needed.

**Then install**:
```bash
# From Option A build above, run:
"dist/MPCC Dashboard Setup x.x.x.exe"
```

Installer creates Start Menu shortcut and `%APPDATA%/mpcc-dashboard/` data folder.

---

---

## First Run

1. Open the app — you land on the **Overview** screen
2. Click **+ Add Project** → choose **Discovered** to point at a directory containing a `PROJECT_STATE.md`, or **Manual** to create a project from scratch
3. To auto-scan a folder: go to **Settings** → add a Watch Directory → click Refresh

---

## Production Installation & Usage

**After running `npm run build`:**

1. Locate the installer: `dist/MPCC Dashboard Setup x.x.x.exe`
2. Run the installer — NSIS wizard guides setup
3. App installs to `C:\Program Files\MPCC Dashboard\`
4. Windows Start Menu shortcut created automatically
5. Data saved to `%APPDATA%/mpcc-dashboard/`:
   - `projects-manual.json` — manually created projects
   - `projects-discovered.json` — auto-discovered projects + deployed flag
   - `settings.json` — watch directories, preferences
   - `notes-<projectId>.json` — per-project notes

**Upgrading**:
- Reinstall using new `.exe` — data is NOT touched (persists in `%APPDATA%/`)
- Safe to upgrade without losing project state, decisions, or deployed flags

**Troubleshooting**:
- Projects not auto-discovering? → **Settings** → verify watch directory path → click **Scan Now**
- Lost data? Check `%APPDATA%/mpcc-dashboard/` — files are there
- Git log not showing? Ensure Git is on `PATH` (`git --version` in terminal)

---

## Project structure

```
mpcc-dashboard/
├── packages/
│   ├── main/               # Electron main process (Node.js)
│   │   ├── main.ts         # IPC handlers, window setup
│   │   ├── preload.ts      # contextBridge API surface
│   │   └── services/
│   │       ├── discovery.ts  # Scans directories for PROJECT_STATE.md
│   │       ├── parser.ts     # Parses forge ecosystem files
│   │       └── storage.ts    # JSON read/write helpers
│   └── renderer/           # React app (runs in Electron BrowserWindow)
│       └── src/
│           ├── App.tsx           # Root — routing + state
│           ├── screens/          # Full-page views
│           │   ├── Overview.tsx
│           │   ├── ProjectDetail.tsx
│           │   ├── TaskManager.tsx
│           │   └── Settings.tsx
│           ├── components/       # Shared UI components
│           ├── lib/ipc.ts        # Typed IPC client (Electron + browser fallback)
│           ├── types.ts          # Shared TypeScript interfaces
│           └── mockData.ts       # Browser-mode seed data
├── scripts/
│   └── start-electron.js   # Waits for Vite before launching Electron
├── tailwind.config.js
├── tsconfig.main.json
├── tsconfig.renderer.json (via vite.config.ts)
└── package.json
```

---

## Data storage

All app data lives in `%APPDATA%/mpcc-dashboard/` (Windows):

| File | Contents |
|---|---|
| `projects-manual.json` | Manually created projects + their steps/decisions |
| `projects-discovered.json` | Auto-scanned projects + user overrides (deployed flag) |
| `tasks.json` | Global task list |
| `notes-<projectId>.json` | Per-project notes |
| `settings.json` | Watch directories, theme |

The app never writes to your project folders — it only reads `PROJECT_STATE.md`, `DECISIONS.md`, `ISSUES_LOG.md`, and `ACTION_PLAN.md`.

---

## Keyboard shortcuts

| Shortcut | Action |
|---|---|
| `Ctrl+K` | Focus search |
| `Escape` | Clear search / close modal |

---

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev mode: Vite + TSC watch + Electron |
| `npm run build` | Full production build + NSIS installer |
| `npm run build:main` | Compile main process only |
| `npm run build:renderer` | Bundle renderer only |
| `npm run type-check` | TypeScript check (no emit) |

---

## Tech stack

- **Electron 32** — desktop shell + Node.js IPC
- **React 18** + **TypeScript 5** — renderer UI
- **Vite 4** — renderer bundler (dev HMR + prod build)
- **Tailwind CSS 3** — styling
- **Lucide React** — icons
- **electron-builder** — packaging + NSIS installer
