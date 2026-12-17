-- Nimbus OS — Cloudflare D1 Initial Schema Migration
-- Single-owner personal workspace architecture (protected by Cloudflare Access)
-- No multi-user, login, password, or registration tables.

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS workspace (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  owner_email TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS workspace_settings (
  id TEXT PRIMARY KEY NOT NULL,
  workspace_id TEXT NOT NULL,
  theme TEXT NOT NULL DEFAULT 'dark' CHECK (theme IN ('light', 'dark')),
  wallpaper TEXT NOT NULL DEFAULT 'alpine-dusk',
  preferences TEXT NOT NULL DEFAULT '{}',
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (workspace_id) REFERENCES workspace(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS installed_apps (
  id TEXT PRIMARY KEY NOT NULL,
  workspace_id TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  version TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1,
  pinned_desktop INTEGER NOT NULL DEFAULT 1,
  pinned_dock INTEGER NOT NULL DEFAULT 0,
  permissions TEXT NOT NULL DEFAULT '[]',
  installed_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (workspace_id) REFERENCES workspace(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS files_metadata (
  id TEXT PRIMARY KEY NOT NULL,
  workspace_id TEXT NOT NULL,
  path TEXT NOT NULL UNIQUE,
  parent_path TEXT NOT NULL,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('folder', 'file')),
  mime_type TEXT NOT NULL DEFAULT 'text/plain',
  size INTEGER NOT NULL DEFAULT 0,
  storage_provider TEXT NOT NULL DEFAULT 'd1-inline' CHECK (storage_provider IN ('d1-inline', 'github-repo', 'github-artifact')),
  storage_reference TEXT NOT NULL DEFAULT '',
  content_preview TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (workspace_id) REFERENCES workspace(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_files_parent_path ON files_metadata(parent_path);
CREATE INDEX IF NOT EXISTS idx_files_path ON files_metadata(path);

CREATE TABLE IF NOT EXISTS execution_jobs (
  id TEXT PRIMARY KEY NOT NULL,
  workspace_id TEXT NOT NULL,
  workflow_type TEXT NOT NULL,
  command TEXT NOT NULL DEFAULT '',
  target_path TEXT NOT NULL DEFAULT '/home/owner/Projects',
  github_run_id INTEGER,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'dispatched', 'in_progress', 'completed', 'failed', 'cancelled')),
  submitted_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  completed_at TEXT,
  result_reference TEXT,
  logs TEXT DEFAULT '',
  error_message TEXT,
  FOREIGN KEY (workspace_id) REFERENCES workspace(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_execution_jobs_submitted ON execution_jobs(submitted_at DESC);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY NOT NULL,
  workspace_id TEXT NOT NULL,
  action TEXT NOT NULL,
  details TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (workspace_id) REFERENCES workspace(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at DESC);

-- Seed default single-owner personal workspace
INSERT OR IGNORE INTO workspace (id, name, owner_email)
VALUES ('primary', 'Nimbus Personal Workspace', 'owner@example.com');

INSERT OR IGNORE INTO workspace_settings (id, workspace_id, theme, wallpaper, preferences)
VALUES (
  'primary-settings',
  'primary',
  'dark',
  'alpine-dusk',
  '{"fontScale":"default","animations":true,"showDesktopIcons":true,"dockPosition":"bottom","virtualDesktopCount":3,"clock24h":true,"notificationsEnabled":true,"language":"en-US"}'
);
