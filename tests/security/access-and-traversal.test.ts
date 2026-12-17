import { describe, expect, it } from 'vitest';
import { handleApiRequest } from '../../worker/api-router.ts';
import type { WorkerEnv } from '../../worker/cf-access.ts';
import { LocalSnapshotNimbusStore } from '../../worker/d1-store.ts';

describe('Nimbus OS Access & Traversal Security', () => {
  it('blocks API calls lacking Cloudflare Access JWT when Access is configured', async () => {
    const store = new LocalSnapshotNimbusStore();
    const prodEnv: WorkerEnv = {
      OWNER_EMAIL: 'owner@example.com',
      CF_ACCESS_TEAM_DOMAIN: 'https://acme.cloudflareaccess.com',
      CF_ACCESS_AUD: 'aud-1234567890',
    };

    const res = await handleApiRequest(new Request('http://localhost/api/v1/workspace'), prodEnv, store);
    expect(res.status).toBe(403);
    const body = (await res.json()) as { error: string };
    expect(body.error).toContain('Cf-Access-Jwt-Assertion');
  });

  it('rejects path traversal via API endpoints', async () => {
    const store = new LocalSnapshotNimbusStore();
    const env: WorkerEnv = { OWNER_EMAIL: 'owner@example.com' };

    const res = await handleApiRequest(
      new Request('http://localhost/api/v1/files', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          path: '/home/owner/../../secret.txt',
          type: 'file',
          content: 'nope',
        }),
      }),
      env,
      store
    );
    expect(res.status).toBe(400);
  });

  it('never leaks server secrets in /api/v1/github/status', async () => {
    const store = new LocalSnapshotNimbusStore();
    const env: WorkerEnv = {
      OWNER_EMAIL: 'owner@example.com',
      GITHUB_TOKEN: 'ghp_example_secret_should_never_leak',
      GITHUB_OWNER: 'owner',
    };

    // Only check that status payload omits token even if GitHub fetch fails offline
    const res = await handleApiRequest(new Request('http://localhost/api/v1/github/status'), env, store);
    const raw = await res.text();
    expect(raw).not.toContain('ghp_example_secret_should_never_leak');
  });
});
