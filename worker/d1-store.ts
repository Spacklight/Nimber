import { DEFAULT_INSTALLED_APPS, DEFAULT_VIRTUAL_FILES } from '../shared/default-vfs.ts';
import { getBaseName, getParentPath, normalizeVirtualPath, SecurityValidationError } from '../shared/security.ts';
import type {
  AuditLog,
  ExecutionJob,
  InstalledAppRecord,
  JobStatus,
  VirtualFile,
  Workspace,
  WorkspacePreferences,
  WorkspaceSettings,
} from '../shared/types.ts';

export interface D1PreparedStatementLike {
  bind(...values: unknown[]): D1PreparedStatementLike;
  first<T = unknown>(): Promise<T | null>;
  all<T = unknown>(): Promise<{ results: T[] }>;
  run(): Promise<{ success: boolean }>;
}

export interface D1DatabaseLike {
  prepare(sql: string): D1PreparedStatementLike;
}

export const DEFAULT_PREFERENCES: WorkspacePreferences = {
  fontScale: 'default',
  animations: true,
  showDesktopIcons: true,
  dockPosition: 'bottom',
  virtualDesktopCount: 3,
  clock24h: true,
  notificationsEnabled: true,
  language: 'en-US',
  shortcuts: {
    launcher: 'Alt+Space',
    terminal: 'Ctrl+Alt+T',
    fileManager: 'Ctrl+Alt+F',
    codeStudio: 'Ctrl+Alt+C',
    switchDesktopNext: 'Ctrl+Alt+Right',
    switchDesktopPrev: 'Ctrl+Alt+Left',
  },
};

export interface NimbusStore {
  ensureSeeded(ownerEmail: string): Promise<void>;
  getWorkspace(): Promise<Workspace>;
  getSettings(): Promise<WorkspaceSettings>;
  updateSettings(patch: Partial<Pick<WorkspaceSettings, 'theme' | 'wallpaper'>> & { preferences?: Partial<WorkspacePreferences> }): Promise<WorkspaceSettings>;
  listApps(): Promise<InstalledAppRecord[]>;
  updateApp(id: string, patch: Partial<Pick<InstalledAppRecord, 'enabled' | 'pinned_desktop' | 'pinned_dock' | 'version'>>): Promise<InstalledAppRecord | null>;
  listFiles(parentPath?: string, query?: string): Promise<VirtualFile[]>;
  getFileByPath(path: string): Promise<VirtualFile | null>;
  upsertFile(file: Omit<VirtualFile, 'id' | 'workspace_id' | 'created_at' | 'updated_at'>): Promise<VirtualFile>;
  renameOrMoveFile(oldPath: string, newPath: string): Promise<VirtualFile>;
  copyFile(sourcePath: string, targetPath: string): Promise<VirtualFile>;
  deleteFile(path: string): Promise<number>;
  listJobs(): Promise<ExecutionJob[]>;
  getJob(id: string): Promise<ExecutionJob | null>;
  createJob(job: ExecutionJob): Promise<ExecutionJob>;
  updateJob(id: string, patch: Partial<ExecutionJob>): Promise<ExecutionJob | null>;
  countActiveJobs(): Promise<number>;
  listAuditLogs(limit?: number): Promise<AuditLog[]>;
  addAuditLog(action: string, details: string): Promise<void>;
}

/**
 * Production Cloudflare D1 implementation
 */
export class D1NimbusStore implements NimbusStore {
  private readonly db: D1DatabaseLike;

  constructor(db: D1DatabaseLike) {
    this.db = db;
  }

  async ensureSeeded(ownerEmail: string): Promise<void> {
    const existing = await this.db
      .prepare('SELECT id FROM workspace WHERE id = ?')
      .bind('primary')
      .first<{ id: string }>();

    if (!existing) {
      await this.db
        .prepare('INSERT OR IGNORE INTO workspace (id, name, owner_email) VALUES (?, ?, ?)')
        .bind('primary', 'Nimbus Personal Workspace', ownerEmail)
        .run();

      await this.db
        .prepare(
          'INSERT OR IGNORE INTO workspace_settings (id, workspace_id, theme, wallpaper, preferences) VALUES (?, ?, ?, ?, ?)'
        )
        .bind('primary-settings', 'primary', 'dark', 'alpine-dusk', JSON.stringify(DEFAULT_PREFERENCES))
        .run();
    }

    const fileCount = await this.db
      .prepare('SELECT COUNT(*) as cnt FROM files_metadata WHERE workspace_id = ?')
      .bind('primary')
      .first<{ cnt: number }>();

    if (!fileCount || fileCount.cnt === 0) {
      for (const f of DEFAULT_VIRTUAL_FILES) {
        await this.db
          .prepare(
            `INSERT OR IGNORE INTO files_metadata
             (id, workspace_id, path, parent_path, name, type, mime_type, size, storage_provider, storage_reference, content_preview, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .bind(
            f.id,
            f.workspace_id,
            f.path,
            f.parent_path,
            f.name,
            f.type,
            f.mime_type,
            f.size,
            f.storage_provider,
            f.storage_reference,
            f.content_preview,
            f.created_at,
            f.updated_at
          )
          .run();
      }
    }

    const appCount = await this.db
      .prepare('SELECT COUNT(*) as cnt FROM installed_apps WHERE workspace_id = ?')
      .bind('primary')
      .first<{ cnt: number }>();

    if (!appCount || appCount.cnt === 0) {
      for (const app of DEFAULT_INSTALLED_APPS) {
        await this.db
          .prepare(
            `INSERT OR IGNORE INTO installed_apps
             (id, workspace_id, name, category, version, enabled, pinned_desktop, pinned_dock, permissions, installed_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .bind(
            app.id,
            app.workspace_id,
            app.name,
            app.category,
            app.version,
            app.enabled ? 1 : 0,
            app.pinned_desktop ? 1 : 0,
            app.pinned_dock ? 1 : 0,
            JSON.stringify(app.permissions),
            app.installed_at
          )
          .run();
      }
    }
  }

  async getWorkspace(): Promise<Workspace> {
    const row = await this.db
      .prepare('SELECT id, name, owner_email, created_at FROM workspace WHERE id = ?')
      .bind('primary')
      .first<Workspace>();
    if (!row) {
      throw new Error('Primary workspace missing from D1');
    }
    return row;
  }

  async getSettings(): Promise<WorkspaceSettings> {
    const row = await this.db
      .prepare('SELECT id, workspace_id, theme, wallpaper, preferences, updated_at FROM workspace_settings WHERE workspace_id = ?')
      .bind('primary')
      .first<{
        id: string;
        workspace_id: string;
        theme: 'light' | 'dark';
        wallpaper: string;
        preferences: string;
        updated_at: string;
      }>();

    if (!row) {
      return {
        id: 'primary-settings',
        workspace_id: 'primary',
        theme: 'dark',
        wallpaper: 'alpine-dusk',
        preferences: DEFAULT_PREFERENCES,
        updated_at: new Date().toISOString(),
      };
    }

    let parsedPrefs = DEFAULT_PREFERENCES;
    try {
      parsedPrefs = { ...DEFAULT_PREFERENCES, ...(JSON.parse(row.preferences) as Partial<WorkspacePreferences>) };
    } catch {
      parsedPrefs = DEFAULT_PREFERENCES;
    }

    return {
      ...row,
      preferences: parsedPrefs,
    };
  }

  async updateSettings(
    patch: Partial<Pick<WorkspaceSettings, 'theme' | 'wallpaper'>> & { preferences?: Partial<WorkspacePreferences> }
  ): Promise<WorkspaceSettings> {
    const current = await this.getSettings();
    const nextTheme = patch.theme === 'light' || patch.theme === 'dark' ? patch.theme : current.theme;
    const nextWallpaper = typeof patch.wallpaper === 'string' && patch.wallpaper.trim() ? patch.wallpaper.trim() : current.wallpaper;
    const nextPrefs = patch.preferences ? { ...current.preferences, ...patch.preferences } : current.preferences;
    const now = new Date().toISOString();

    await this.db
      .prepare('UPDATE workspace_settings SET theme = ?, wallpaper = ?, preferences = ?, updated_at = ? WHERE workspace_id = ?')
      .bind(nextTheme, nextWallpaper, JSON.stringify(nextPrefs), now, 'primary')
      .run();

    return {
      ...current,
      theme: nextTheme,
      wallpaper: nextWallpaper,
      preferences: nextPrefs,
      updated_at: now,
    };
  }

  async listApps(): Promise<InstalledAppRecord[]> {
    const { results } = await this.db
      .prepare('SELECT * FROM installed_apps WHERE workspace_id = ? ORDER BY name ASC')
      .bind('primary')
      .all<{
        id: string;
        workspace_id: string;
        name: string;
        category: string;
        version: string;
        enabled: number;
        pinned_desktop: number;
        pinned_dock: number;
        permissions: string;
        installed_at: string;
      }>();

    return results.map((r) => ({
      ...r,
      enabled: Boolean(r.enabled),
      pinned_desktop: Boolean(r.pinned_desktop),
      pinned_dock: Boolean(r.pinned_dock),
      permissions: JSON.parse(r.permissions || '[]') as string[],
    }));
  }

  async updateApp(
    id: string,
    patch: Partial<Pick<InstalledAppRecord, 'enabled' | 'pinned_desktop' | 'pinned_dock' | 'version'>>
  ): Promise<InstalledAppRecord | null> {
    const apps = await this.listApps();
    const existing = apps.find((a) => a.id === id);
    if (!existing) return null;

    const next: InstalledAppRecord = {
      ...existing,
      enabled: patch.enabled ?? existing.enabled,
      pinned_desktop: patch.pinned_desktop ?? existing.pinned_desktop,
      pinned_dock: patch.pinned_dock ?? existing.pinned_dock,
      version: patch.version ?? existing.version,
    };

    await this.db
      .prepare(
        'UPDATE installed_apps SET enabled = ?, pinned_desktop = ?, pinned_dock = ?, version = ? WHERE id = ? AND workspace_id = ?'
      )
      .bind(
        next.enabled ? 1 : 0,
        next.pinned_desktop ? 1 : 0,
        next.pinned_dock ? 1 : 0,
        next.version,
        id,
        'primary'
      )
      .run();

    return next;
  }

  async listFiles(parentPath?: string, query?: string): Promise<VirtualFile[]> {
    if (query && query.trim()) {
      const like = `%${query.trim().toLowerCase()}%`;
      const { results } = await this.db
        .prepare(
          'SELECT * FROM files_metadata WHERE workspace_id = ? AND (LOWER(name) LIKE ? OR LOWER(path) LIKE ?) ORDER BY type DESC, name ASC'
        )
        .bind('primary', like, like)
        .all<VirtualFile>();
      return results;
    }

    if (parentPath) {
      const safeParent = normalizeVirtualPath(parentPath);
      const { results } = await this.db
        .prepare('SELECT * FROM files_metadata WHERE workspace_id = ? AND parent_path = ? ORDER BY type DESC, name ASC')
        .bind('primary', safeParent)
        .all<VirtualFile>();
      return results;
    }

    const { results } = await this.db
      .prepare('SELECT * FROM files_metadata WHERE workspace_id = ? ORDER BY path ASC')
      .bind('primary')
      .all<VirtualFile>();
    return results;
  }

  async getFileByPath(path: string): Promise<VirtualFile | null> {
    const safePath = normalizeVirtualPath(path);
    return this.db
      .prepare('SELECT * FROM files_metadata WHERE workspace_id = ? AND path = ?')
      .bind('primary', safePath)
      .first<VirtualFile>();
  }

  async upsertFile(
    file: Omit<VirtualFile, 'id' | 'workspace_id' | 'created_at' | 'updated_at'>
  ): Promise<VirtualFile> {
    const safePath = normalizeVirtualPath(file.path);
    const parentPath = getParentPath(safePath);
    const name = getBaseName(safePath);
    const now = new Date().toISOString();
    const existing = await this.getFileByPath(safePath);

    if (existing) {
      await this.db
        .prepare(
          `UPDATE files_metadata SET mime_type = ?, size = ?, storage_provider = ?, storage_reference = ?, content_preview = ?, updated_at = ?
           WHERE id = ?`
        )
        .bind(
          file.mime_type,
          file.size,
          file.storage_provider,
          file.storage_reference,
          file.content_preview,
          now,
          existing.id
        )
        .run();
      return { ...existing, ...file, path: safePath, parent_path: parentPath, name, updated_at: now };
    }

    const id = `vfs-${crypto.randomUUID()}`;
    await this.db
      .prepare(
        `INSERT INTO files_metadata
         (id, workspace_id, path, parent_path, name, type, mime_type, size, storage_provider, storage_reference, content_preview, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        id,
        'primary',
        safePath,
        parentPath,
        name,
        file.type,
        file.mime_type,
        file.size,
        file.storage_provider,
        file.storage_reference,
        file.content_preview,
        now,
        now
      )
      .run();

    return {
      id,
      workspace_id: 'primary',
      path: safePath,
      parent_path: parentPath,
      name,
      type: file.type,
      mime_type: file.mime_type,
      size: file.size,
      storage_provider: file.storage_provider,
      storage_reference: file.storage_reference,
      content_preview: file.content_preview,
      created_at: now,
      updated_at: now,
    };
  }

  async renameOrMoveFile(oldPath: string, newPath: string): Promise<VirtualFile> {
    const safeOld = normalizeVirtualPath(oldPath);
    const safeNew = normalizeVirtualPath(newPath);
    const existing = await this.getFileByPath(safeOld);
    if (!existing) {
      throw new SecurityValidationError('Source path not found', 404);
    }
    const targetConflict = await this.getFileByPath(safeNew);
    if (targetConflict) {
      throw new SecurityValidationError('Target path already exists', 409);
    }
    const now = new Date().toISOString();
    const newParent = getParentPath(safeNew);
    const newName = getBaseName(safeNew);

    await this.db
      .prepare('UPDATE files_metadata SET path = ?, parent_path = ?, name = ?, updated_at = ? WHERE id = ?')
      .bind(safeNew, newParent, newName, now, existing.id)
      .run();

    if (existing.type === 'folder') {
      const { results: children } = await this.db
        .prepare('SELECT * FROM files_metadata WHERE workspace_id = ? AND path LIKE ?')
        .bind('primary', `${safeOld}/%`)
        .all<VirtualFile>();

      for (const child of children) {
        const updatedChildPath = safeNew + child.path.slice(safeOld.length);
        await this.db
          .prepare('UPDATE files_metadata SET path = ?, parent_path = ?, updated_at = ? WHERE id = ?')
          .bind(updatedChildPath, getParentPath(updatedChildPath), now, child.id)
          .run();
      }
    }

    return { ...existing, path: safeNew, parent_path: newParent, name: newName, updated_at: now };
  }

  async copyFile(sourcePath: string, targetPath: string): Promise<VirtualFile> {
    const safeSrc = normalizeVirtualPath(sourcePath);
    const safeDst = normalizeVirtualPath(targetPath);
    const src = await this.getFileByPath(safeSrc);
    if (!src) {
      throw new SecurityValidationError('Source path not found', 404);
    }
    return this.upsertFile({
      path: safeDst,
      parent_path: getParentPath(safeDst),
      name: getBaseName(safeDst),
      type: src.type,
      mime_type: src.mime_type,
      size: src.size,
      storage_provider: src.storage_provider,
      storage_reference: src.storage_reference,
      content_preview: src.content_preview,
    });
  }

  async deleteFile(path: string): Promise<number> {
    const safePath = normalizeVirtualPath(path);
    if (safePath === '/home' || safePath === '/home/owner') {
      throw new SecurityValidationError('Cannot delete root home directory', 400);
    }
    const target = await this.getFileByPath(safePath);
    if (!target) return 0;

    await this.db.prepare('DELETE FROM files_metadata WHERE id = ?').bind(target.id).run();
    if (target.type === 'folder') {
      await this.db
        .prepare('DELETE FROM files_metadata WHERE workspace_id = ? AND path LIKE ?')
        .bind('primary', `${safePath}/%`)
        .run();
    }
    return 1;
  }

  async listJobs(): Promise<ExecutionJob[]> {
    const { results } = await this.db
      .prepare('SELECT * FROM execution_jobs WHERE workspace_id = ? ORDER BY submitted_at DESC LIMIT 100')
      .bind('primary')
      .all<ExecutionJob>();
    return results;
  }

  async getJob(id: string): Promise<ExecutionJob | null> {
    return this.db
      .prepare('SELECT * FROM execution_jobs WHERE id = ? AND workspace_id = ?')
      .bind(id, 'primary')
      .first<ExecutionJob>();
  }

  async createJob(job: ExecutionJob): Promise<ExecutionJob> {
    await this.db
      .prepare(
        `INSERT INTO execution_jobs
         (id, workspace_id, workflow_type, command, target_path, github_run_id, status, submitted_at, completed_at, result_reference, logs, error_message)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        job.id,
        job.workspace_id,
        job.workflow_type,
        job.command,
        job.target_path,
        job.github_run_id,
        job.status,
        job.submitted_at,
        job.completed_at,
        job.result_reference,
        job.logs,
        job.error_message
      )
      .run();
    return job;
  }

  async updateJob(id: string, patch: Partial<ExecutionJob>): Promise<ExecutionJob | null> {
    const existing = await this.getJob(id);
    if (!existing) return null;
    const next: ExecutionJob = { ...existing, ...patch };
    await this.db
      .prepare(
        `UPDATE execution_jobs
         SET github_run_id = ?, status = ?, completed_at = ?, result_reference = ?, logs = ?, error_message = ?
         WHERE id = ? AND workspace_id = ?`
      )
      .bind(
        next.github_run_id,
        next.status,
        next.completed_at,
        next.result_reference,
        next.logs,
        next.error_message,
        id,
        'primary'
      )
      .run();
    return next;
  }

  async countActiveJobs(): Promise<number> {
    const row = await this.db
      .prepare(
        `SELECT COUNT(*) as cnt FROM execution_jobs WHERE workspace_id = ? AND status IN ('queued', 'dispatched', 'in_progress')`
      )
      .bind('primary')
      .first<{ cnt: number }>();
    return row?.cnt ?? 0;
  }

  async listAuditLogs(limit = 50): Promise<AuditLog[]> {
    const { results } = await this.db
      .prepare('SELECT * FROM audit_logs WHERE workspace_id = ? ORDER BY created_at DESC LIMIT ?')
      .bind('primary', limit)
      .all<AuditLog>();
    return results;
  }

  async addAuditLog(action: string, details: string): Promise<void> {
    await this.db
      .prepare('INSERT INTO audit_logs (id, workspace_id, action, details, created_at) VALUES (?, ?, ?, ?, ?)')
      .bind(`audit-${crypto.randomUUID()}`, 'primary', action, details, new Date().toISOString())
      .run();
  }
}

export interface PersistedLocalSnapshot {
  workspace: Workspace;
  settings: WorkspaceSettings;
  apps: InstalledAppRecord[];
  files: VirtualFile[];
  jobs: ExecutionJob[];
  auditLogs: AuditLog[];
}

/**
 * In-memory + optional disk-snapshot store used for Vitest and AI Studio local Express preview
 * (Exact same contract as D1NimbusStore)
 */
export class LocalSnapshotNimbusStore implements NimbusStore {
  private state: PersistedLocalSnapshot;
  private readonly persistFn?: (snapshot: PersistedLocalSnapshot) => void;

  constructor(initial?: PersistedLocalSnapshot, persistFn?: (snapshot: PersistedLocalSnapshot) => void) {
    this.persistFn = persistFn;
    this.state = initial ?? {
      workspace: {
        id: 'primary',
        name: 'Nimbus Personal Workspace',
        owner_email: 'owner@example.com',
        created_at: new Date().toISOString(),
      },
      settings: {
        id: 'primary-settings',
        workspace_id: 'primary',
        theme: 'dark',
        wallpaper: 'alpine-dusk',
        preferences: DEFAULT_PREFERENCES,
        updated_at: new Date().toISOString(),
      },
      apps: [...DEFAULT_INSTALLED_APPS],
      files: [...DEFAULT_VIRTUAL_FILES],
      jobs: [],
      auditLogs: [],
    };
  }

  private flush() {
    this.persistFn?.(this.state);
  }

  async ensureSeeded(ownerEmail: string): Promise<void> {
    if (!this.state.workspace.owner_email || this.state.workspace.owner_email === 'owner@example.com') {
      this.state.workspace.owner_email = ownerEmail;
    }
    if (this.state.files.length === 0) {
      this.state.files = [...DEFAULT_VIRTUAL_FILES];
    }
    if (this.state.apps.length === 0) {
      this.state.apps = [...DEFAULT_INSTALLED_APPS];
    }
    this.flush();
  }

  async getWorkspace(): Promise<Workspace> {
    return this.state.workspace;
  }

  async getSettings(): Promise<WorkspaceSettings> {
    return {
      ...this.state.settings,
      preferences: { ...DEFAULT_PREFERENCES, ...this.state.settings.preferences },
    };
  }

  async updateSettings(
    patch: Partial<Pick<WorkspaceSettings, 'theme' | 'wallpaper'>> & { preferences?: Partial<WorkspacePreferences> }
  ): Promise<WorkspaceSettings> {
    const current = await this.getSettings();
    const next: WorkspaceSettings = {
      ...current,
      theme: patch.theme === 'light' || patch.theme === 'dark' ? patch.theme : current.theme,
      wallpaper: typeof patch.wallpaper === 'string' && patch.wallpaper.trim() ? patch.wallpaper.trim() : current.wallpaper,
      preferences: patch.preferences ? { ...current.preferences, ...patch.preferences } : current.preferences,
      updated_at: new Date().toISOString(),
    };
    this.state.settings = next;
    this.flush();
    return next;
  }

  async listApps(): Promise<InstalledAppRecord[]> {
    return [...this.state.apps].sort((a, b) => a.name.localeCompare(b.name));
  }

  async updateApp(
    id: string,
    patch: Partial<Pick<InstalledAppRecord, 'enabled' | 'pinned_desktop' | 'pinned_dock' | 'version'>>
  ): Promise<InstalledAppRecord | null> {
    const idx = this.state.apps.findIndex((a) => a.id === id);
    if (idx === -1) return null;
    this.state.apps[idx] = { ...this.state.apps[idx], ...patch };
    this.flush();
    return this.state.apps[idx];
  }

  async listFiles(parentPath?: string, query?: string): Promise<VirtualFile[]> {
    let list = this.state.files;
    if (query && query.trim()) {
      const q = query.trim().toLowerCase();
      list = list.filter((f) => f.name.toLowerCase().includes(q) || f.path.toLowerCase().includes(q));
    } else if (parentPath) {
      const safeParent = normalizeVirtualPath(parentPath);
      list = list.filter((f) => f.parent_path === safeParent);
    }
    return [...list].sort((a, b) => {
      if (a.type !== b.type) return a.type === 'folder' ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
  }

  async getFileByPath(path: string): Promise<VirtualFile | null> {
    const safePath = normalizeVirtualPath(path);
    return this.state.files.find((f) => f.path === safePath) ?? null;
  }

  async upsertFile(
    file: Omit<VirtualFile, 'id' | 'workspace_id' | 'created_at' | 'updated_at'>
  ): Promise<VirtualFile> {
    const safePath = normalizeVirtualPath(file.path);
    const parentPath = getParentPath(safePath);
    const name = getBaseName(safePath);
    const now = new Date().toISOString();
    const idx = this.state.files.findIndex((f) => f.path === safePath);

    if (idx >= 0) {
      const updated: VirtualFile = {
        ...this.state.files[idx],
        ...file,
        path: safePath,
        parent_path: parentPath,
        name,
        updated_at: now,
      };
      this.state.files[idx] = updated;
      this.flush();
      return updated;
    }

    const created: VirtualFile = {
      id: `vfs-${crypto.randomUUID()}`,
      workspace_id: 'primary',
      path: safePath,
      parent_path: parentPath,
      name,
      type: file.type,
      mime_type: file.mime_type,
      size: file.size,
      storage_provider: file.storage_provider,
      storage_reference: file.storage_reference,
      content_preview: file.content_preview,
      created_at: now,
      updated_at: now,
    };
    this.state.files.push(created);
    this.flush();
    return created;
  }

  async renameOrMoveFile(oldPath: string, newPath: string): Promise<VirtualFile> {
    const safeOld = normalizeVirtualPath(oldPath);
    const safeNew = normalizeVirtualPath(newPath);
    const idx = this.state.files.findIndex((f) => f.path === safeOld);
    if (idx === -1) throw new SecurityValidationError('Source path not found', 404);
    if (this.state.files.some((f) => f.path === safeNew)) {
      throw new SecurityValidationError('Target path already exists', 409);
    }

    const now = new Date().toISOString();
    const existing = this.state.files[idx];
    const updated: VirtualFile = {
      ...existing,
      path: safeNew,
      parent_path: getParentPath(safeNew),
      name: getBaseName(safeNew),
      updated_at: now,
    };
    this.state.files[idx] = updated;

    if (existing.type === 'folder') {
      this.state.files = this.state.files.map((item) => {
        if (item.path.startsWith(safeOld + '/')) {
          const nextPath = safeNew + item.path.slice(safeOld.length);
          return { ...item, path: nextPath, parent_path: getParentPath(nextPath), updated_at: now };
        }
        return item;
      });
    }
    this.flush();
    return updated;
  }

  async copyFile(sourcePath: string, targetPath: string): Promise<VirtualFile> {
    const safeSrc = normalizeVirtualPath(sourcePath);
    const safeDst = normalizeVirtualPath(targetPath);
    const src = await this.getFileByPath(safeSrc);
    if (!src) throw new SecurityValidationError('Source path not found', 404);
    return this.upsertFile({
      path: safeDst,
      parent_path: getParentPath(safeDst),
      name: getBaseName(safeDst),
      type: src.type,
      mime_type: src.mime_type,
      size: src.size,
      storage_provider: src.storage_provider,
      storage_reference: src.storage_reference,
      content_preview: src.content_preview,
    });
  }

  async deleteFile(path: string): Promise<number> {
    const safePath = normalizeVirtualPath(path);
    if (safePath === '/home' || safePath === '/home/owner') {
      throw new SecurityValidationError('Cannot delete root home directory', 400);
    }
    const before = this.state.files.length;
    this.state.files = this.state.files.filter(
      (f) => f.path !== safePath && !f.path.startsWith(safePath + '/')
    );
    const removed = before - this.state.files.length;
    if (removed > 0) this.flush();
    return removed;
  }

  async listJobs(): Promise<ExecutionJob[]> {
    return [...this.state.jobs].sort((a, b) => b.submitted_at.localeCompare(a.submitted_at)).slice(0, 100);
  }

  async getJob(id: string): Promise<ExecutionJob | null> {
    return this.state.jobs.find((j) => j.id === id) ?? null;
  }

  async createJob(job: ExecutionJob): Promise<ExecutionJob> {
    this.state.jobs.unshift(job);
    this.flush();
    return job;
  }

  async updateJob(id: string, patch: Partial<ExecutionJob>): Promise<ExecutionJob | null> {
    const idx = this.state.jobs.findIndex((j) => j.id === id);
    if (idx === -1) return null;
    this.state.jobs[idx] = { ...this.state.jobs[idx], ...patch };
    this.flush();
    return this.state.jobs[idx];
  }

  async countActiveJobs(): Promise<number> {
    const active: JobStatus[] = ['queued', 'dispatched', 'in_progress'];
    return this.state.jobs.filter((j) => active.includes(j.status)).length;
  }

  async listAuditLogs(limit = 50): Promise<AuditLog[]> {
    return [...this.state.auditLogs].slice(0, limit);
  }

  async addAuditLog(action: string, details: string): Promise<void> {
    this.state.auditLogs.unshift({
      id: `audit-${crypto.randomUUID()}`,
      workspace_id: 'primary',
      action,
      details,
      created_at: new Date().toISOString(),
    });
    if (this.state.auditLogs.length > 250) {
      this.state.auditLogs.length = 250;
    }
    this.flush();
  }
}
