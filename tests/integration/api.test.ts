import { describe, expect, it } from 'vitest';
import { handleApiRequest } from '../../worker/api-router.ts';
import type { WorkerEnv } from '../../worker/cf-access.ts';
import { LocalSnapshotNimbusStore } from '../../worker/d1-store.ts';

function makeEnv(overrides: Partial<WorkerEnv> = {}): WorkerEnv {
  return {
    OWNER_EMAIL: 'owner@example.com',
    MAX_CONCURRENT_JOBS: '2',
    ...overrides,
  };
}

describe('Nimbus OS API v1 Integration', () => {
  it('returns health and workspace state', async () => {
    const store = new LocalSnapshotNimbusStore();
    const env = makeEnv();

    const health = await handleApiRequest(new Request('http://localhost/api/v1/health'), env, store);
    expect(health.status).toBe(200);
    const healthJson = (await health.json()) as { ok: boolean; version: string };
    expect(healthJson.ok).toBe(true);
    expect(healthJson.version).toBe('v1');

    const ws = await handleApiRequest(new Request('http://localhost/api/v1/workspace'), env, store);
    expect(ws.status).toBe(200);
    const wsJson = (await ws.json()) as { workspace: { name: string } };
    expect(wsJson.workspace.name).toBe('Nimbus Personal Workspace');
  });

  it('persists settings updates across requests', async () => {
    const store = new LocalSnapshotNimbusStore();
    const env = makeEnv();

    const putRes = await handleApiRequest(
      new Request('http://localhost/api/v1/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ theme: 'light', wallpaper: 'studio-daylight' }),
      }),
      env,
      store
    );
    expect(putRes.status).toBe(200);

    const getRes = await handleApiRequest(new Request('http://localhost/api/v1/settings'), env, store);
    const data = (await getRes.json()) as { settings: { theme: string; wallpaper: string } };
    expect(data.settings.theme).toBe('light');
    expect(data.settings.wallpaper).toBe('studio-daylight');
  });

  it('performs full virtual file CRUD, ZIP creation, and extraction', async () => {
    const store = new LocalSnapshotNimbusStore();
    const env = makeEnv();

    const createRes = await handleApiRequest(
      new Request('http://localhost/api/v1/files', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          path: '/home/owner/Projects/hello.py',
          type: 'file',
          content: 'print("nimbus")\n',
        }),
      }),
      env,
      store
    );
    expect(createRes.status).toBe(201);

    const zipRes = await handleApiRequest(
      new Request('http://localhost/api/v1/files/zip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourceDir: '/home/owner/Projects/telemetry-analyzer',
          archivePath: '/home/owner/Temporary/telemetry.zip',
        }),
      }),
      env,
      store
    );
    expect(zipRes.status).toBe(200);
    const zipData = (await zipRes.json()) as { entries: number };
    expect(zipData.entries).toBeGreaterThan(0);

    const unzipRes = await handleApiRequest(
      new Request('http://localhost/api/v1/files/unzip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          archivePath: '/home/owner/Temporary/telemetry.zip',
          targetDir: '/home/owner/Temporary/out',
        }),
      }),
      env,
      store
    );
    expect(unzipRes.status).toBe(200);
    const unzipData = (await unzipRes.json()) as { extracted: string[] };
    expect(unzipData.extracted.length).toBeGreaterThan(0);

    const delRes = await handleApiRequest(
      new Request('http://localhost/api/v1/files?path=' + encodeURIComponent('/home/owner/Projects/hello.py'), {
        method: 'DELETE',
      }),
      env,
      store
    );
    expect(delRes.status).toBe(200);
  });

  it('submits execution jobs, handles failures, and records audit logs', async () => {
    const store = new LocalSnapshotNimbusStore();
    const env = makeEnv();

    const okJobRes = await handleApiRequest(
      new Request('http://localhost/api/v1/execution/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workflow_type: 'android-build',
          command: './gradlew assembleDebug',
          target_path: '/home/owner/Android/NimbusFieldNotes',
        }),
      }),
      env,
      store
    );
    expect(okJobRes.status).toBe(201);
    const okJob = (await okJobRes.json()) as { job: { id: string; status: string } };
    expect(okJob.job.status).toBe('completed');

    const failJobRes = await handleApiRequest(
      new Request('http://localhost/api/v1/execution/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workflow_type: 'general-execution',
          command: 'fail-test',
          target_path: '/home/owner/Projects',
        }),
      }),
      env,
      store
    );
    const failJob = (await failJobRes.json()) as { job: { status: string; error_message: string } };
    expect(failJob.job.status).toBe('failed');
    expect(failJob.job.error_message).toContain('non-zero');

    const auditRes = await handleApiRequest(new Request('http://localhost/api/v1/audit-logs'), env, store);
    const auditData = (await auditRes.json()) as { logs: unknown[] };
    expect(auditData.logs.length).toBeGreaterThanOrEqual(2);
  });
});
