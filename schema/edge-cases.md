# Edge Cases & Failure Scenarios — MPCC Dashboard
**Date**: 2026-05-22 | **Status**: ✅ LOCKED

---

## Edge Cases

| # | Scenario | Handling |
|---|---|---|
| 1 | Empty project list (first launch) | Show onboarding: "Add your first project path to get started" |
| 2 | Project path no longer exists | Warning icon on card; disable detail view; offer "Remove" |
| 3 | Missing project_state.md at path | Show error: "No project_state.md found at [path]"; don't add |
| 4 | Malformed project_state.md (parse fail) | Show error in UI; preserve last good snapshot; offer retry |
| 5 | Missing fields (no Phase or Status) | Defaults: phase=0, status="Planning"; log warning |
| 6 | Task references nonexistent project | Orphan task: still visible, project link broken |
| 7 | Note references deleted project | Note preserved; show "Project deleted" message |
| 8 | Very large project_state.md (10MB+) | Parse with size check; warn user; show abridged view |
| 9 | Concurrent task edit | JSON write atomicity; last write wins; refresh prompt |
| 10 | Empty task title or note content | Reject submission; show validation error |
| 11 | Duplicate project path | Detect on add; show error: "Project already tracked" |
| 12 | Project name conflict | Auto-append suffix: "(2)", "(3)" |

---

## Failure Scenarios

| # | Failure | Cause | Handling |
|---|---|---|---|
| 1 | File system read fails | Permission denied, disk error, network path offline | Show toast: "Cannot read [path]"; retry on next refresh |
| 2 | File watcher dies | OS-level watcher crashes | Fallback to 30s polling; log error |
| 3 | JSON parsing fails | Corrupted file, invalid encoding | Keep last good snapshot; show warning; manual refresh |
| 4 | Disk full (can't save) | No space to write | Critical alert: "Disk full"; cache input in memory |
| 5 | File deleted externally | Another process deletes project_state.md | Read fails gracefully; show "file missing" |
| 6 | Invalid UTF-8 encoding | Non-UTF-8 chars in file | Fallback encoding; log error; show warning |
| 7 | Circular decision references | Decision A → B → A in file | Parse successfully; warn: "Circular dependency" |
| 8 | Orphaned data references | Task.projectId points to deleted Project | Keep task; remove link; log issue |
| 9 | IPC channel timeout | Main process unresponsive | Show loading state >5s → error: "Backend timeout" |
| 10 | Electron crash | Main or renderer process dies | Auto-restart with last state from JSON files |
