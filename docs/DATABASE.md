# Database Design — Cloudflare D1

Schema source: `migrations/0001_initial.sql`.

## Tables

| Table | Purpose |
| :--- | :--- |
| `workspace` | Single-owner workspace record (`primary`) and authorized `owner_email`. |
| `workspace_settings` | Persisted `theme` (`light`/`dark`), `wallpaper`, and JSON `preferences`. |
| `installed_apps` | Registered OS applications, enable state, desktop/dock pinning, permissions. |
| `files_metadata` | Virtual filesystem tree (`/home/owner/...`), MIME types, sizes, and storage provider references. |
| `execution_jobs` | Remote GitHub Actions job queue, `github_run_id`, status, logs, and artifact references. |
| `audit_logs` | Security and workspace mutation audit trail. |

No user accounts, password hashes, registration, or session tables exist because authentication is handled exclusively by Cloudflare Access.
