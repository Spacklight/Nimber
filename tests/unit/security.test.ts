import { describe, expect, it } from 'vitest';
import {
  normalizeVirtualPath,
  SecurityValidationError,
  validateCommandInput,
  validateFileContentSize,
  validateRepoName,
  validateSafeExternalUrl,
  validateWorkflowType,
} from '../../shared/security.ts';

describe('Nimbus OS Security Validators', () => {
  it('allows valid paths inside /home/owner', () => {
    expect(normalizeVirtualPath('/home/owner/Projects/app/main.py')).toBe('/home/owner/Projects/app/main.py');
    expect(normalizeVirtualPath('/home/owner')).toBe('/home/owner');
  });

  it('rejects path traversal, backslashes, null bytes, and escaping home', () => {
    expect(() => normalizeVirtualPath('/home/owner/../etc/passwd')).toThrow(SecurityValidationError);
    expect(() => normalizeVirtualPath('/etc/passwd')).toThrow(SecurityValidationError);
    expect(() => normalizeVirtualPath('/home/owner/foo\\bar')).toThrow(SecurityValidationError);
    expect(() => normalizeVirtualPath('/home/owner/foo\0bar')).toThrow(SecurityValidationError);
  });

  it('validates workflow allowlist strictly', () => {
    expect(validateWorkflowType('android-build')).toBe('android-build');
    expect(() => validateWorkflowType('arbitrary-shell')).toThrow(SecurityValidationError);
  });

  it('rejects empty or oversized commands', () => {
    expect(validateCommandInput('python main.py')).toBe('python main.py');
    expect(() => validateCommandInput('')).toThrow(SecurityValidationError);
    expect(() => validateCommandInput('a'.repeat(2005))).toThrow(SecurityValidationError);
  });

  it('enforces 5 MB file upload size limit', () => {
    expect(validateFileContentSize('hello')).toBe(5);
    expect(() => validateFileContentSize('x'.repeat(5 * 1024 * 1024 + 10))).toThrow(SecurityValidationError);
  });

  it('validates repository names', () => {
    expect(validateRepoName('nimbus-os-runner')).toBe('nimbus-os-runner');
    expect(() => validateRepoName('../bad-repo')).toThrow(SecurityValidationError);
  });

  it('blocks private/loopback/non-http URLs in browser validator', () => {
    expect(validateSafeExternalUrl('https://developers.cloudflare.com').hostname).toBe('developers.cloudflare.com');
    expect(() => validateSafeExternalUrl('http://127.0.0.1:8080')).toThrow(SecurityValidationError);
    expect(() => validateSafeExternalUrl('http://169.254.169.254/latest/meta-data')).toThrow(SecurityValidationError);
    expect(() => validateSafeExternalUrl('javascript:alert(1)')).toThrow(SecurityValidationError);
  });
});
