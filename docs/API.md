# API Reference (`/api/v1`)

All routes except `GET /api/v1/health` verify `Cf-Access-Jwt-Assertion` when `CF_ACCESS_TEAM_DOMAIN` and `CF_ACCESS_AUD` are configured.

## Core & Workspace

- `GET /api/v1/health` — Service health, GitHub secret configuration state, Access gate state.
- `GET /api/v1/workspace` — Workspace metadata and authenticated owner email.
- `GET /api/v1/settings` — Workspace theme, wallpaper, and preferences.
- `PUT /api/v1/settings` — Update workspace settings persistently.
- `GET /api/v1/apps` & `PUT /api/v1/apps/:id` — Manage installed applications, shortcuts, and enable states.
- `GET /api/v1/audit-logs` — Recent workspace & security audit trail.

## Virtual Filesystem

- `GET /api/v1/files?dir=/home/owner/Projects` — List directory or search (`?q=...`), read (`?path=...&mode=read`), or download (`?path=...&mode=download`).
- `POST /api/v1/files` — Create folder or file (enforces 5 MB inline limit and `/home/owner` confinement).
- `PUT /api/v1/files` — Save content (`action: 'save'`), rename/move (`action: 'rename' | 'move'`), or copy (`action: 'copy'`).
- `DELETE /api/v1/files?path=...` — Delete file or folder recursively.
- `POST /api/v1/files/zip` & `POST /api/v1/files/unzip` — Server-side ZIP creation and extraction.

## Remote Execution Engine

- `POST /api/v1/execution/submit` — Validate workflow allowlist, enforce `MAX_CONCURRENT_JOBS`, dispatch GitHub Actions workflow (or preview validation when unconfigured).
- `GET /api/v1/execution/jobs` — List execution job history.
- `GET /api/v1/execution/jobs/:id` — Poll job status and refresh live GitHub Actions run status.
- `GET /api/v1/execution/jobs/:id/logs` — Retrieve execution logs.
- `POST /api/v1/execution/jobs/:id/cancel` — Cancel queued/running job on GitHub Actions.

## GitHub Integration Proxy

- `GET /api/v1/github/status`
- `GET /api/v1/github/repositories`, `POST /api/v1/github/repositories`, `DELETE /api/v1/github/repositories/:name`
- `GET /api/v1/github/contents`, `PUT /api/v1/github/contents`, `DELETE /api/v1/github/contents`
- `GET /api/v1/github/branches`, `POST /api/v1/github/branches`
- `GET /api/v1/github/commits`, `GET /api/v1/github/pulls`, `POST /api/v1/github/pulls`, `GET /api/v1/github/issues`, `POST /api/v1/github/issues`
- `GET /api/v1/github/workflows`, `POST /api/v1/github/workflows/dispatch`, `GET /api/v1/github/runs`
- `GET /api/v1/github/runs/:id/artifacts`, `GET /api/v1/github/artifacts/:id/download`
- `GET /api/v1/github/releases`, `POST /api/v1/github/releases`
