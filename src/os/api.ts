import type {
  AuditLog,
  ExecutionJob,
  GitHubConnectionStatus,
  InstalledAppRecord,
  VirtualFile,
  WorkflowType,
  Workspace,
  WorkspacePreferences,
  WorkspaceSettings,
} from '../../shared/types.ts';

async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const resp = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });
  const data = (await resp.json()) as T & { ok?: boolean; error?: string };
  if (!resp.ok || (data && typeof data === 'object' && 'ok' in data && data.ok === false)) {
    throw new Error((data as { error?: string }).error || `Request failed (${resp.status})`);
  }
  return data;
}

export const nimbusApi = {
  health: () =>
    apiFetch<{
      ok: boolean;
      githubConfigured: boolean;
      accessProtected: boolean;
      timestamp: string;
    }>('/api/v1/health'),

  getWorkspace: () =>
    apiFetch<{
      workspace: Workspace;
      accessMode: 'cloudflare-access' | 'local-dev';
      authenticatedEmail: string;
    }>('/api/v1/workspace'),

  getSettings: () => apiFetch<{ settings: WorkspaceSettings }>('/api/v1/settings'),

  updateSettings: (
    patch: Partial<Pick<WorkspaceSettings, 'theme' | 'wallpaper'>> & {
      preferences?: Partial<WorkspacePreferences>;
    }
  ) =>
    apiFetch<{ settings: WorkspaceSettings }>('/api/v1/settings', {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),

  listApps: () => apiFetch<{ apps: InstalledAppRecord[] }>('/api/v1/apps'),

  updateApp: (
    id: string,
    patch: Partial<Pick<InstalledAppRecord, 'enabled' | 'pinned_desktop' | 'pinned_dock' | 'version'>>
  ) =>
    apiFetch<{ app: InstalledAppRecord }>(`/api/v1/apps/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),

  listFiles: (dir?: string, q?: string) => {
    const params = new URLSearchParams();
    if (dir) params.set('dir', dir);
    if (q) params.set('q', q);
    const qs = params.toString();
    return apiFetch<{ files: VirtualFile[] }>(`/api/v1/files${qs ? `?${qs}` : ''}`);
  },

  readFile: (path: string) =>
    apiFetch<{ file: VirtualFile }>(`/api/v1/files?path=${encodeURIComponent(path)}&mode=read`),

  createFile: (payload: {
    path: string;
    type: 'file' | 'folder';
    mime_type?: string;
    content?: string;
  }) =>
    apiFetch<{ file: VirtualFile }>('/api/v1/files', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  saveFile: (path: string, content: string, mime_type?: string) =>
    apiFetch<{ file: VirtualFile }>('/api/v1/files', {
      method: 'PUT',
      body: JSON.stringify({ action: 'save', path, content, mime_type }),
    }),

  renameOrMoveFile: (action: 'rename' | 'move' | 'copy', path: string, targetPath: string) =>
    apiFetch<{ file: VirtualFile }>('/api/v1/files', {
      method: 'PUT',
      body: JSON.stringify({ action, path, targetPath }),
    }),

  deleteFile: (path: string) =>
    apiFetch<{ deleted: number }>(`/api/v1/files?path=${encodeURIComponent(path)}`, {
      method: 'DELETE',
    }),

  zipFolder: (sourceDir: string, archivePath?: string) =>
    apiFetch<{ file: VirtualFile; entries: number }>('/api/v1/files/zip', {
      method: 'POST',
      body: JSON.stringify({ sourceDir, archivePath }),
    }),

  unzipArchive: (archivePath: string, targetDir: string) =>
    apiFetch<{ extracted: string[] }>('/api/v1/files/unzip', {
      method: 'POST',
      body: JSON.stringify({ archivePath, targetDir }),
    }),

  submitExecution: (payload: {
    workflow_type: WorkflowType;
    command: string;
    target_path?: string;
    inputs?: Record<string, string>;
  }) =>
    apiFetch<{ job: ExecutionJob }>('/api/v1/execution/submit', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listJobs: () => apiFetch<{ jobs: ExecutionJob[] }>('/api/v1/execution/jobs'),

  getJob: (id: string) => apiFetch<{ job: ExecutionJob }>(`/api/v1/execution/jobs/${encodeURIComponent(id)}`),

  cancelJob: (id: string) =>
    apiFetch<{ job: ExecutionJob }>(`/api/v1/execution/jobs/${encodeURIComponent(id)}/cancel`, {
      method: 'POST',
    }),

  getGitHubStatus: () => apiFetch<{ status: GitHubConnectionStatus }>('/api/v1/github/status'),

  listRepos: () => apiFetch<{ configured: boolean; repositories: unknown[] }>('/api/v1/github/repositories'),

  createRepo: (name: string, description: string, isPrivate = true) =>
    apiFetch<{ repository: unknown }>('/api/v1/github/repositories', {
      method: 'POST',
      body: JSON.stringify({ name, description, private: isPrivate }),
    }),

  deleteRepo: (name: string) =>
    apiFetch<{ deleted: boolean }>(`/api/v1/github/repositories/${encodeURIComponent(name)}`, {
      method: 'DELETE',
    }),

  getRepoContents: (repo: string, path = '', ref?: string) => {
    const params = new URLSearchParams({ repo, path });
    if (ref) params.set('ref', ref);
    return apiFetch<{ contents: unknown }>(`/api/v1/github/contents?${params.toString()}`);
  },

  commitRepoFile: (payload: {
    repo: string;
    path: string;
    contentBase64: string;
    message: string;
    branch?: string;
    sha?: string;
  }) =>
    apiFetch<{ result: unknown }>('/api/v1/github/contents', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  listBranches: (repo: string) =>
    apiFetch<{ branches: unknown[] }>(`/api/v1/github/branches?repo=${encodeURIComponent(repo)}`),

  createBranch: (repo: string, name: string, sha: string) =>
    apiFetch<{ branch: unknown }>('/api/v1/github/branches', {
      method: 'POST',
      body: JSON.stringify({ repo, name, sha }),
    }),

  listCommits: (repo: string, branch?: string) =>
    apiFetch<{ commits: unknown[] }>(
      `/api/v1/github/commits?repo=${encodeURIComponent(repo)}${branch ? `&branch=${encodeURIComponent(branch)}` : ''}`
    ),

  listPulls: (repo: string) =>
    apiFetch<{ pulls: unknown[] }>(`/api/v1/github/pulls?repo=${encodeURIComponent(repo)}`),

  createPull: (repo: string, title: string, head: string, base: string, body = '') =>
    apiFetch<{ pull: unknown }>('/api/v1/github/pulls', {
      method: 'POST',
      body: JSON.stringify({ repo, title, head, base, body }),
    }),

  listIssues: (repo: string) =>
    apiFetch<{ issues: unknown[] }>(`/api/v1/github/issues?repo=${encodeURIComponent(repo)}`),

  createIssue: (repo: string, title: string, body = '') =>
    apiFetch<{ issue: unknown }>('/api/v1/github/issues', {
      method: 'POST',
      body: JSON.stringify({ repo, title, body }),
    }),

  listWorkflows: (repo?: string) =>
    apiFetch<{ configured: boolean; workflows: unknown[] }>(
      `/api/v1/github/workflows${repo ? `?repo=${encodeURIComponent(repo)}` : ''}`
    ),

  dispatchWorkflow: (workflowFile: string, inputs: Record<string, string>, repo?: string, ref?: string) =>
    apiFetch<{ run: unknown }>('/api/v1/github/workflows/dispatch', {
      method: 'POST',
      body: JSON.stringify({ workflowFile, inputs, repo, ref }),
    }),

  listRuns: (repo?: string) =>
    apiFetch<{ configured: boolean; runs: unknown[] }>(
      `/api/v1/github/runs${repo ? `?repo=${encodeURIComponent(repo)}` : ''}`
    ),

  listArtifacts: (runId: number, repo?: string) =>
    apiFetch<{ artifacts: unknown[] }>(
      `/api/v1/github/runs/${runId}/artifacts${repo ? `?repo=${encodeURIComponent(repo)}` : ''}`
    ),

  listReleases: (repo: string) =>
    apiFetch<{ releases: unknown[] }>(`/api/v1/github/releases?repo=${encodeURIComponent(repo)}`),

  createRelease: (repo: string, tagName: string, name: string, body = '') =>
    apiFetch<{ release: unknown }>('/api/v1/github/releases', {
      method: 'POST',
      body: JSON.stringify({ repo, tagName, name, body }),
    }),

  listAuditLogs: () => apiFetch<{ logs: AuditLog[] }>('/api/v1/audit-logs'),
};
