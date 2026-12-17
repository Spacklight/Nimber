import type { WorkflowType } from './types.ts';

export const ALLOWED_WORKFLOW_TYPES: readonly WorkflowType[] = [
  'general-execution',
  'python-execution',
  'node-execution',
  'java-execution',
  'kotlin-execution',
  'cpp-execution',
  'android-build',
  'android-test',
  'zip-utility',
  'project-test',
] as const;

export const WORKFLOW_FILE_MAP: Record<WorkflowType, string> = {
  'general-execution': 'general-execution.yml',
  'python-execution': 'python-execution.yml',
  'node-execution': 'node-execution.yml',
  'java-execution': 'java-execution.yml',
  'kotlin-execution': 'kotlin-execution.yml',
  'cpp-execution': 'cpp-execution.yml',
  'android-build': 'android-build.yml',
  'android-test': 'android-test.yml',
  'zip-utility': 'zip-utility.yml',
  'project-test': 'project-test.yml',
};

export const VFS_ROOT = '/home/owner';
export const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB safe limit for D1/GitHub inline APIs
export const MAX_PATH_LENGTH = 512;

export class SecurityValidationError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = 'SecurityValidationError';
    this.status = status;
  }
}

export function normalizeVirtualPath(rawPath: string): string {
  if (typeof rawPath !== 'string' || !rawPath.trim()) {
    throw new SecurityValidationError('Path is required');
  }
  if (rawPath.includes('\0') || rawPath.includes('\\')) {
    throw new SecurityValidationError('Invalid characters in path');
  }
  const trimmed = rawPath.trim();
  if (trimmed.length > MAX_PATH_LENGTH) {
    throw new SecurityValidationError('Path exceeds maximum length');
  }

  const segments = trimmed.split('/').filter(Boolean);
  const resolved: string[] = [];
  for (const segment of segments) {
    if (segment === '.' || segment === '..') {
      throw new SecurityValidationError('Path traversal segments are forbidden');
    }
    if (/[\x00-\x1f\x7f]/.test(segment)) {
      throw new SecurityValidationError('Control characters in path are forbidden');
    }
    resolved.push(segment);
  }

  const normalized = '/' + resolved.join('/');
  if (normalized !== '/home' && normalized !== VFS_ROOT && !normalized.startsWith(VFS_ROOT + '/')) {
    throw new SecurityValidationError(`Path must reside inside ${VFS_ROOT}`);
  }
  return normalized;
}

export function getParentPath(normalizedPath: string): string {
  if (normalizedPath === '/' || normalizedPath === '/home' || normalizedPath === VFS_ROOT) {
    return '/home';
  }
  const idx = normalizedPath.lastIndexOf('/');
  return idx <= 0 ? '/' : normalizedPath.slice(0, idx);
}

export function getBaseName(normalizedPath: string): string {
  const idx = normalizedPath.lastIndexOf('/');
  return idx === -1 ? normalizedPath : normalizedPath.slice(idx + 1);
}

export function validateWorkflowType(value: unknown): WorkflowType {
  if (typeof value !== 'string' || !(ALLOWED_WORKFLOW_TYPES as readonly string[]).includes(value)) {
    throw new SecurityValidationError(`Unsupported workflow type: ${String(value)}`);
  }
  return value as WorkflowType;
}

export function validateCommandInput(cmd: unknown): string {
  if (typeof cmd !== 'string') {
    throw new SecurityValidationError('Command must be a string');
  }
  const trimmed = cmd.trim();
  if (trimmed.length === 0 || trimmed.length > 2000) {
    throw new SecurityValidationError('Command must be between 1 and 2000 characters');
  }
  if (/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(trimmed)) {
    throw new SecurityValidationError('Command contains illegal control characters');
  }
  return trimmed;
}

export function validateFileContentSize(content: string): number {
  const bytes = new TextEncoder().encode(content).byteLength;
  if (bytes > MAX_FILE_BYTES) {
    throw new SecurityValidationError(
      `File exceeds ${Math.round(MAX_FILE_BYTES / (1024 * 1024))} MB safe API limit`
    );
  }
  return bytes;
}

export function validateRepoName(name: unknown): string {
  if (typeof name !== 'string' || !/^[A-Za-z0-9._-]{1,100}$/.test(name)) {
    throw new SecurityValidationError('Invalid repository name');
  }
  return name;
}

export function validateGitRef(ref: unknown): string {
  if (typeof ref !== 'string' || !/^[A-Za-z0-9._\/-]{1,120}$/.test(ref) || ref.includes('..')) {
    throw new SecurityValidationError('Invalid Git branch or ref name');
  }
  return ref;
}

export function validateSafeExternalUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new SecurityValidationError('Invalid URL');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new SecurityValidationError('Only HTTP and HTTPS protocols are permitted');
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host.startsWith('169.254.') ||
    host.startsWith('10.') ||
    host.startsWith('192.168.') ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host)
  ) {
    throw new SecurityValidationError('Private and loopback network addresses are blocked');
  }
  return parsed;
}
