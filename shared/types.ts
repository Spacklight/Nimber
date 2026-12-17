export type ThemeMode = 'light' | 'dark';

export interface Workspace {
  id: string;
  name: string;
  owner_email: string;
  created_at: string;
}

export interface WorkspacePreferences {
  fontScale: 'compact' | 'default' | 'comfortable';
  animations: boolean;
  showDesktopIcons: boolean;
  dockPosition: 'bottom' | 'left';
  virtualDesktopCount: number;
  clock24h: boolean;
  notificationsEnabled: boolean;
  language: string;
  shortcuts: Record<string, string>;
}

export interface WorkspaceSettings {
  id: string;
  workspace_id: string;
  theme: ThemeMode;
  wallpaper: string;
  preferences: WorkspacePreferences;
  updated_at: string;
}

export type StorageProvider = 'd1-inline' | 'github-repo' | 'github-artifact';

export interface VirtualFile {
  id: string;
  workspace_id: string;
  path: string;
  parent_path: string;
  name: string;
  type: 'folder' | 'file';
  mime_type: string;
  size: number;
  storage_provider: StorageProvider;
  storage_reference: string;
  content_preview: string;
  created_at: string;
  updated_at: string;
}

export type WorkflowType =
  | 'general-execution'
  | 'python-execution'
  | 'node-execution'
  | 'java-execution'
  | 'kotlin-execution'
  | 'cpp-execution'
  | 'android-build'
  | 'android-test'
  | 'zip-utility'
  | 'project-test';

export type JobStatus =
  | 'queued'
  | 'dispatched'
  | 'in_progress'
  | 'completed'
  | 'failed'
  | 'cancelled';

export interface ExecutionJob {
  id: string;
  workspace_id: string;
  workflow_type: WorkflowType;
  command: string;
  target_path: string;
  github_run_id: number | null;
  status: JobStatus;
  submitted_at: string;
  completed_at: string | null;
  result_reference: string | null;
  logs: string;
  error_message: string | null;
  execution_mode?: 'github-actions' | 'preview-sandbox';
}

export interface InstalledAppRecord {
  id: string;
  workspace_id: string;
  name: string;
  category: string;
  version: string;
  enabled: boolean;
  pinned_desktop: boolean;
  pinned_dock: boolean;
  permissions: string[];
  installed_at: string;
}

export interface AuditLog {
  id: string;
  workspace_id: string;
  action: string;
  details: string;
  created_at: string;
}

export interface GitHubConnectionStatus {
  configured: boolean;
  owner: string;
  executionRepo: string;
  defaultBranch: string;
  authenticatedUser?: string;
  rateLimitRemaining?: number;
  error?: string;
}

export interface DownloadItem {
  id: string;
  name: string;
  source: string;
  size: number;
  status: 'completed' | 'in_progress' | 'failed';
  createdAt: string;
  url?: string;
}

export interface OSNotification {
  id: string;
  title: string;
  message: string;
  severity: 'info' | 'success' | 'warning' | 'error';
  timestamp: string;
  read: boolean;
  appId?: string;
}
