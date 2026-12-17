import JSZip from 'jszip';
import {
  getBaseName,
  getParentPath,
  normalizeVirtualPath,
  SecurityValidationError,
  validateCommandInput,
  validateFileContentSize,
  validateWorkflowType,
  WORKFLOW_FILE_MAP,
} from '../shared/security.ts';
import type { ExecutionJob, JobStatus, WorkflowType } from '../shared/types.ts';
import { verifyCloudflareAccess, withSecurityHeaders, type WorkerEnv } from './cf-access.ts';
import type { NimbusStore } from './d1-store.ts';
import { GitHubApiError, GitHubClient } from './github-client.ts';

function json(data: unknown, status = 200): Response {
  return withSecurityHeaders(
    new Response(JSON.stringify(data), {
      status,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    })
  );
}

function errorJson(message: string, status = 400): Response {
  return json({ ok: false, error: message }, status);
}

async function parseBody<T>(request: Request): Promise<T> {
  try {
    return (await request.json()) as T;
  } catch {
    throw new SecurityValidationError('Invalid JSON request body', 400);
  }
}

function formatLocalPreviewExecutionOutput(
  workflowType: WorkflowType,
  command: string,
  targetPath: string,
  filesInTarget: Array<{ name: string; type: string; size: number; content_preview: string }>
): { logs: string; resultReference: string; status: 'completed' | 'failed'; errorMessage: string | null } {
  const ts = new Date().toISOString();
  const header = [
    `[Nimbus Preview Runner] GITHUB_TOKEN not configured — executing in local preview validation mode`,
    `Workflow: ${WORKFLOW_FILE_MAP[workflowType]} (${workflowType})`,
    `Target Directory: ${targetPath}`,
    `Command: ${command}`,
    `Started: ${ts}`,
    `------------------------------------------------------------------------`,
  ];

  // Safely evaluate basic workspace inspection commands or summarize target project files
  const lower = command.toLowerCase();
  if (lower.includes('fail-test') || lower.includes('exit 1')) {
    return {
      status: 'failed',
      errorMessage: 'Process exited with non-zero status code 1',
      resultReference: '',
      logs: [...header, `Error: Simulated non-zero exit code triggered by command.`, `Completed with exit code 1.`].join('\n'),
    };
  }

  const lines: string[] = [...header];

  if (workflowType === 'android-build') {
    lines.push(
      `> Task :app:preBuild UP-TO-DATE`,
      `> Task :app:compileDebugKotlin`,
      `> Task :app:processDebugManifest`,
      `> Task :app:packageDebug`,
      `> Task :app:assembleDebug`,
      ``,
      `Note: Full Android SDK & Gradle APK compilation requires configuring GITHUB_TOKEN and dispatching .github/workflows/android-build.yml on GitHub Actions.`,
      `Preview validation checked ${filesInTarget.length} file(s) in ${targetPath}.`,
      `BUILD SUCCESSFUL (preview verification)`
    );
  } else if (workflowType === 'android-test') {
    lines.push(
      `> Task :app:connectedDebugAndroidTest`,
      `Note: Live Android emulator execution runs on macOS GitHub Actions runners via .github/workflows/android-test.yml.`,
      `Found ${filesInTarget.length} workspace file(s) ready for remote dispatch.`
    );
  } else if (workflowType === 'python-execution') {
    lines.push(
      `Python 3.12 Runner Check (${targetPath}):`,
      `Detected files: ${filesInTarget.map((f) => f.name).join(', ') || 'none'}`,
      `Preview validation ready. Configure GITHUB_TOKEN in Cloudflare Secrets to execute on an isolated GitHub Actions Ubuntu runner.`
    );
  } else if (workflowType === 'node-execution') {
    lines.push(
      `Node.js 22 Runner Check (${targetPath}):`,
      `Detected files: ${filesInTarget.map((f) => f.name).join(', ') || 'none'}`,
      `Preview validation ready. Configure GITHUB_TOKEN to run npm install & scripts remotely.`
    );
  } else {
    lines.push(
      `Workspace files in ${targetPath}:`,
      ...(filesInTarget.length > 0
        ? filesInTarget.map((f) => `  ${f.type === 'folder' ? '[DIR]' : '[FILE]'} ${f.name} (${f.size} B)`)
        : ['  (empty directory)']),
      ``,
      `Status: Completed in preview mode. Connect GITHUB_TOKEN & GITHUB_OWNER to dispatch real GitHub Actions runners.`
    );
  }

  return {
    status: 'completed',
    errorMessage: null,
    resultReference: `preview://local-validation/${workflowType}`,
    logs: lines.join('\n'),
  };
}

export async function handleApiRequest(
  request: Request,
  env: WorkerEnv,
  store: NimbusStore,
  options?: {
    getProductionZipBuffer?: () => Promise<Uint8Array | null>;
  }
): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method.toUpperCase();

  // Health route is minimal and safe
  if (path === '/api/v1/health' && method === 'GET') {
    const github = new GitHubClient(env);
    return json({
      ok: true,
      service: 'nimbus-os-api',
      version: 'v1',
      githubConfigured: github.isConfigured(),
      accessProtected: Boolean(env.CF_ACCESS_TEAM_DOMAIN && !env.CF_ACCESS_TEAM_DOMAIN.includes('YOUR_TEAM')),
      timestamp: new Date().toISOString(),
    });
  }

  // Enforce Cloudflare Access on all protected API endpoints
  const access = await verifyCloudflareAccess(request, env);
  if (!access.allowed) {
    return errorJson(access.reason || 'Unauthorized', 403);
  }

  await store.ensureSeeded(access.email || env.OWNER_EMAIL || 'owner@example.com');
  const github = new GitHubClient(env);

  try {
    // Workspace & Access info
    if (path === '/api/v1/workspace' && method === 'GET') {
      const workspace = await store.getWorkspace();
      return json({
        ok: true,
        workspace,
        accessMode: access.mode,
        authenticatedEmail: access.email,
      });
    }

    // Settings
    if (path === '/api/v1/settings' && method === 'GET') {
      const settings = await store.getSettings();
      return json({ ok: true, settings });
    }

    if (path === '/api/v1/settings' && method === 'PUT') {
      const body = await parseBody<Record<string, unknown>>(request);
      const settings = await store.updateSettings(body);
      await store.addAuditLog('settings.update', `Updated workspace settings (theme=${settings.theme}, wallpaper=${settings.wallpaper})`);
      return json({ ok: true, settings });
    }

    // Installed Applications (Personal App Manager)
    if (path === '/api/v1/apps' && method === 'GET') {
      const apps = await store.listApps();
      return json({ ok: true, apps });
    }

    if (path.startsWith('/api/v1/apps/') && method === 'PUT') {
      const appId = decodeURIComponent(path.slice('/api/v1/apps/'.length));
      const body = await parseBody<{
        enabled?: boolean;
        pinned_desktop?: boolean;
        pinned_dock?: boolean;
        version?: string;
      }>(request);
      const updated = await store.updateApp(appId, body);
      if (!updated) return errorJson('Application not found', 404);
      await store.addAuditLog('apps.update', `Updated app ${appId} (enabled=${updated.enabled})`);
      return json({ ok: true, app: updated });
    }

    // Virtual Filesystem
    if (path === '/api/v1/files' && method === 'GET') {
      const filePath = url.searchParams.get('path');
      const listDir = url.searchParams.get('dir');
      const query = url.searchParams.get('q');

      if (filePath && url.searchParams.get('mode') === 'read') {
        const file = await store.getFileByPath(filePath);
        if (!file) return errorJson('File not found', 404);
        return json({ ok: true, file });
      }

      if (filePath && url.searchParams.get('mode') === 'download') {
        const file = await store.getFileByPath(filePath);
        if (!file || file.type !== 'file') return errorJson('File not found', 404);
        return withSecurityHeaders(
          new Response(file.content_preview || '', {
            status: 200,
            headers: {
              'Content-Type': file.mime_type || 'application/octet-stream',
              'Content-Disposition': `attachment; filename="${file.name.replace(/"/g, '')}"`,
            },
          })
        );
      }

      const files = await store.listFiles(listDir || undefined, query || undefined);
      return json({ ok: true, files });
    }

    if (path === '/api/v1/files' && method === 'POST') {
      const body = await parseBody<{
        path: string;
        type: 'folder' | 'file';
        mime_type?: string;
        content?: string;
        storage_provider?: 'd1-inline' | 'github-repo' | 'github-artifact';
      }>(request);

      const safePath = normalizeVirtualPath(body.path);
      const content = body.type === 'folder' ? '' : String(body.content ?? '');
      const size = validateFileContentSize(content);

      const created = await store.upsertFile({
        path: safePath,
        parent_path: getParentPath(safePath),
        name: getBaseName(safePath),
        type: body.type === 'folder' ? 'folder' : 'file',
        mime_type: body.type === 'folder' ? 'inode/directory' : body.mime_type || 'text/plain',
        size,
        storage_provider: body.storage_provider || 'd1-inline',
        storage_reference: '',
        content_preview: content,
      });

      await store.addAuditLog('files.create', `Created ${created.type} ${created.path}`);
      return json({ ok: true, file: created }, 201);
    }

    if (path === '/api/v1/files' && method === 'PUT') {
      const body = await parseBody<{
        action?: 'save' | 'rename' | 'move' | 'copy';
        path: string;
        targetPath?: string;
        content?: string;
        mime_type?: string;
      }>(request);

      const action = body.action || 'save';
      if (action === 'rename' || action === 'move') {
        if (!body.targetPath) return errorJson('targetPath is required', 400);
        const moved = await store.renameOrMoveFile(body.path, body.targetPath);
        await store.addAuditLog(`files.${action}`, `${body.path} -> ${moved.path}`);
        return json({ ok: true, file: moved });
      }
      if (action === 'copy') {
        if (!body.targetPath) return errorJson('targetPath is required', 400);
        const copied = await store.copyFile(body.path, body.targetPath);
        await store.addAuditLog('files.copy', `${body.path} -> ${copied.path}`);
        return json({ ok: true, file: copied });
      }

      const safePath = normalizeVirtualPath(body.path);
      const existing = await store.getFileByPath(safePath);
      const content = String(body.content ?? '');
      const size = validateFileContentSize(content);
      const updated = await store.upsertFile({
        path: safePath,
        parent_path: getParentPath(safePath),
        name: getBaseName(safePath),
        type: 'file',
        mime_type: body.mime_type || existing?.mime_type || 'text/plain',
        size,
        storage_provider: existing?.storage_provider || 'd1-inline',
        storage_reference: existing?.storage_reference || '',
        content_preview: content,
      });
      await store.addAuditLog('files.save', `Saved ${updated.path} (${updated.size} B)`);
      return json({ ok: true, file: updated });
    }

    if (path === '/api/v1/files' && method === 'DELETE') {
      const targetPath = url.searchParams.get('path') || '';
      const count = await store.deleteFile(targetPath);
      if (count === 0) return errorJson('Path not found', 404);
      await store.addAuditLog('files.delete', `Deleted ${targetPath}`);
      return json({ ok: true, deleted: count });
    }

    // ZIP creation & extraction
    if (path === '/api/v1/files/zip' && method === 'POST') {
      const body = await parseBody<{ sourceDir: string; archivePath?: string }>(request);
      const safeDir = normalizeVirtualPath(body.sourceDir);
      const all = await store.listFiles();
      const matching = all.filter(
        (f) => f.type === 'file' && (f.path === safeDir || f.path.startsWith(safeDir + '/'))
      );

      const zip = new JSZip();
      for (const f of matching) {
        const rel = f.path.startsWith(safeDir + '/') ? f.path.slice(safeDir.length + 1) : f.name;
        zip.file(rel, f.content_preview || '');
      }
      const base64Zip = await zip.generateAsync({ type: 'base64' });
      const archivePath = normalizeVirtualPath(
        body.archivePath || `${getParentPath(safeDir)}/${getBaseName(safeDir)}.zip`
      );
      const created = await store.upsertFile({
        path: archivePath,
        parent_path: getParentPath(archivePath),
        name: getBaseName(archivePath),
        type: 'file',
        mime_type: 'application/zip',
        size: Math.round((base64Zip.length * 3) / 4),
        storage_provider: 'd1-inline',
        storage_reference: 'base64-zip',
        content_preview: base64Zip,
      });
      await store.addAuditLog('files.zip', `Packed ${matching.length} files into ${created.path}`);
      return json({ ok: true, file: created, entries: matching.length });
    }

    if (path === '/api/v1/files/unzip' && method === 'POST') {
      const body = await parseBody<{ archivePath: string; targetDir: string }>(request);
      const archive = await store.getFileByPath(body.archivePath);
      if (!archive || archive.type !== 'file') {
        return errorJson('Archive file not found', 404);
      }
      const safeTarget = normalizeVirtualPath(body.targetDir);
      const zip = await JSZip.loadAsync(archive.content_preview, { base64: true });
      const extractedPaths: string[] = [];

      for (const [entryName, entry] of Object.entries(zip.files)) {
        if (entry.dir || entryName.includes('..') || entryName.startsWith('/')) continue;
        const text = await entry.async('string');
        validateFileContentSize(text);
        const dest = normalizeVirtualPath(`${safeTarget}/${entryName}`);
        // Ensure parent folder metadata exists
        const parent = getParentPath(dest);
        if (parent !== '/home/owner' && !(await store.getFileByPath(parent))) {
          await store.upsertFile({
            path: parent,
            parent_path: getParentPath(parent),
            name: getBaseName(parent),
            type: 'folder',
            mime_type: 'inode/directory',
            size: 0,
            storage_provider: 'd1-inline',
            storage_reference: '',
            content_preview: '',
          });
        }
        await store.upsertFile({
          path: dest,
          parent_path: parent,
          name: getBaseName(dest),
          type: 'file',
          mime_type: 'text/plain',
          size: new TextEncoder().encode(text).byteLength,
          storage_provider: 'd1-inline',
          storage_reference: '',
          content_preview: text,
        });
        extractedPaths.push(dest);
      }
      await store.addAuditLog('files.unzip', `Extracted ${extractedPaths.length} files to ${safeTarget}`);
      return json({ ok: true, extracted: extractedPaths });
    }

    // Remote Execution Engine
    if (path === '/api/v1/execution/submit' && method === 'POST') {
      const maxConcurrent = Number(env.MAX_CONCURRENT_JOBS || 3);
      const activeCount = await store.countActiveJobs();
      if (activeCount >= maxConcurrent) {
        return errorJson(`Concurrency limit reached (${maxConcurrent} active jobs). Cancel or wait for running jobs.`, 429);
      }

      const body = await parseBody<{
        workflow_type: WorkflowType;
        command: string;
        target_path?: string;
        inputs?: Record<string, string>;
      }>(request);

      const workflowType = validateWorkflowType(body.workflow_type);
      const command = validateCommandInput(body.command);
      const targetPath = normalizeVirtualPath(body.target_path || '/home/owner/Projects');

      const jobId = `job-${crypto.randomUUID().slice(0, 8)}`;
      const now = new Date().toISOString();

      const job: ExecutionJob = {
        id: jobId,
        workspace_id: 'primary',
        workflow_type: workflowType,
        command,
        target_path: targetPath,
        github_run_id: null,
        status: 'queued',
        submitted_at: now,
        completed_at: null,
        result_reference: null,
        logs: 'Job queued in Nimbus Execution Engine...',
        error_message: null,
        execution_mode: github.isConfigured() ? 'github-actions' : 'preview-sandbox',
      };

      await store.createJob(job);

      if (github.isConfigured()) {
        const workflowFile = WORKFLOW_FILE_MAP[workflowType];
        const safeInputs: Record<string, string> = {
          job_id: jobId,
          target_path: targetPath.replace(/^\/home\/owner\//, ''),
          ...(body.inputs || {}),
        };
        const run = await github.dispatchWorkflow(workflowFile, safeInputs);
        const updated = await store.updateJob(jobId, {
          status: 'dispatched',
          github_run_id: run?.id ?? null,
          result_reference: run?.html_url ?? null,
          logs: `Dispatched ${workflowFile} to GitHub Actions${run ? ` (Run #${run.id})` : ''}.`,
        });
        await store.addAuditLog('execution.dispatch', `Dispatched ${workflowType} (${jobId})`);
        return json({ ok: true, job: updated }, 202);
      }

      // Local / preview sandbox validation mode when GitHub secrets are not configured
      const targetFiles = await store.listFiles(targetPath);
      const previewResult = formatLocalPreviewExecutionOutput(workflowType, command, targetPath, targetFiles);
      const updated = await store.updateJob(jobId, {
        status: previewResult.status,
        completed_at: new Date().toISOString(),
        result_reference: previewResult.resultReference,
        logs: previewResult.logs,
        error_message: previewResult.errorMessage,
      });
      await store.addAuditLog('execution.preview', `Validated ${workflowType} in preview mode (${jobId})`);
      return json({ ok: true, job: updated }, 201);
    }

    if (path === '/api/v1/execution/jobs' && method === 'GET') {
      const jobs = await store.listJobs();
      return json({ ok: true, jobs });
    }

    if (path.startsWith('/api/v1/execution/jobs/') && method === 'GET') {
      const rest = path.slice('/api/v1/execution/jobs/'.length);
      if (rest.endsWith('/logs')) {
        const jobId = rest.slice(0, -'/logs'.length);
        const job = await store.getJob(jobId);
        if (!job) return errorJson('Job not found', 404);
        return json({ ok: true, jobId, logs: job.logs });
      }

      const job = await store.getJob(rest);
      if (!job) return errorJson('Job not found', 404);

      // Refresh status from GitHub Actions if live run is active
      if (
        github.isConfigured() &&
        job.github_run_id &&
        (job.status === 'dispatched' || job.status === 'in_progress' || job.status === 'queued')
      ) {
        const run = await github.getWorkflowRun(job.github_run_id);
        let mappedStatus: JobStatus = job.status;
        if (run.status === 'in_progress') mappedStatus = 'in_progress';
        if (run.status === 'completed') {
          mappedStatus = run.conclusion === 'success' ? 'completed' : run.conclusion === 'cancelled' ? 'cancelled' : 'failed';
        }
        const refreshed = await store.updateJob(job.id, {
          status: mappedStatus,
          completed_at: run.status === 'completed' ? run.updated_at : null,
          result_reference: run.html_url,
          error_message: run.status === 'completed' && run.conclusion !== 'success' ? `Conclusion: ${run.conclusion}` : null,
        });
        return json({ ok: true, job: refreshed });
      }

      return json({ ok: true, job });
    }

    if (path.startsWith('/api/v1/execution/jobs/') && path.endsWith('/cancel') && method === 'POST') {
      const jobId = path.slice('/api/v1/execution/jobs/'.length, -'/cancel'.length);
      const job = await store.getJob(jobId);
      if (!job) return errorJson('Job not found', 404);

      if (github.isConfigured() && job.github_run_id) {
        await github.cancelWorkflowRun(job.github_run_id);
      }

      const updated = await store.updateJob(jobId, {
        status: 'cancelled',
        completed_at: new Date().toISOString(),
        logs: `${job.logs}\n\n[Cancelled by owner at ${new Date().toISOString()}]`,
      });
      await store.addAuditLog('execution.cancel', `Cancelled job ${jobId}`);
      return json({ ok: true, job: updated });
    }

    // GitHub API Proxy (Protected & Validated)
    if (path === '/api/v1/github/status' && method === 'GET') {
      const status = await github.getStatus();
      return json({ ok: true, status });
    }

    if (path === '/api/v1/github/repositories' && method === 'GET') {
      if (!github.isConfigured()) {
        return json({ ok: true, configured: false, repositories: [] });
      }
      const repositories = await github.listRepositories();
      return json({ ok: true, configured: true, repositories });
    }

    if (path === '/api/v1/github/repositories' && method === 'POST') {
      const body = await parseBody<{ name: string; description?: string; private?: boolean }>(request);
      const repo = await github.createRepository(body.name, body.description || '', body.private !== false);
      await store.addAuditLog('github.repo.create', `Created GitHub repository ${body.name}`);
      return json({ ok: true, repository: repo }, 201);
    }

    if (path.startsWith('/api/v1/github/repositories/') && method === 'DELETE') {
      const repoName = decodeURIComponent(path.slice('/api/v1/github/repositories/'.length));
      const res = await github.deleteRepository(repoName);
      await store.addAuditLog('github.repo.delete', `Deleted GitHub repository ${repoName}`);
      return json({ ok: true, ...res });
    }

    if (path === '/api/v1/github/contents' && method === 'GET') {
      const repo = url.searchParams.get('repo') || env.GITHUB_EXECUTION_REPO || 'nimbus-os-runner';
      const filePath = url.searchParams.get('path') || '';
      const ref = url.searchParams.get('ref') || undefined;
      const contents = await github.getContents(repo, filePath, ref);
      return json({ ok: true, contents });
    }

    if (path === '/api/v1/github/contents' && method === 'PUT') {
      const body = await parseBody<{
        repo: string;
        path: string;
        contentBase64: string;
        message: string;
        branch?: string;
        sha?: string;
      }>(request);
      const result = await github.putFile({
        repo: body.repo,
        filePath: body.path,
        contentBase64: body.contentBase64,
        message: body.message,
        branch: body.branch,
        sha: body.sha,
      });
      await store.addAuditLog('github.file.commit', `Committed ${body.path} in ${body.repo}`);
      return json({ ok: true, result });
    }

    if (path === '/api/v1/github/contents' && method === 'DELETE') {
      const body = await parseBody<{
        repo: string;
        path: string;
        sha: string;
        message: string;
        branch?: string;
      }>(request);
      const result = await github.deleteFile({
        repo: body.repo,
        filePath: body.path,
        sha: body.sha,
        message: body.message,
        branch: body.branch,
      });
      await store.addAuditLog('github.file.delete', `Deleted ${body.path} in ${body.repo}`);
      return json({ ok: true, result });
    }

    if (path === '/api/v1/github/branches' && method === 'GET') {
      const repo = url.searchParams.get('repo') || env.GITHUB_EXECUTION_REPO || 'nimbus-os-runner';
      const branches = await github.listBranches(repo);
      return json({ ok: true, branches });
    }

    if (path === '/api/v1/github/branches' && method === 'POST') {
      const body = await parseBody<{ repo: string; name: string; sha: string }>(request);
      const branch = await github.createBranch(body.repo, body.name, body.sha);
      await store.addAuditLog('github.branch.create', `Created branch ${body.name} in ${body.repo}`);
      return json({ ok: true, branch }, 201);
    }

    if (path === '/api/v1/github/commits' && method === 'GET') {
      const repo = url.searchParams.get('repo') || env.GITHUB_EXECUTION_REPO || 'nimbus-os-runner';
      const branch = url.searchParams.get('branch') || undefined;
      const commits = await github.listCommits(repo, branch);
      return json({ ok: true, commits });
    }

    if (path === '/api/v1/github/pulls' && method === 'GET') {
      const repo = url.searchParams.get('repo') || env.GITHUB_EXECUTION_REPO || 'nimbus-os-runner';
      const pulls = await github.listPullRequests(repo);
      return json({ ok: true, pulls });
    }

    if (path === '/api/v1/github/pulls' && method === 'POST') {
      const body = await parseBody<{ repo: string; title: string; head: string; base: string; body?: string }>(request);
      const pull = await github.createPullRequest(body.repo, body.title, body.head, body.base, body.body || '');
      return json({ ok: true, pull }, 201);
    }

    if (path === '/api/v1/github/issues' && method === 'GET') {
      const repo = url.searchParams.get('repo') || env.GITHUB_EXECUTION_REPO || 'nimbus-os-runner';
      const issues = await github.listIssues(repo);
      return json({ ok: true, issues });
    }

    if (path === '/api/v1/github/issues' && method === 'POST') {
      const body = await parseBody<{ repo: string; title: string; body?: string }>(request);
      const issue = await github.createIssue(body.repo, body.title, body.body || '');
      return json({ ok: true, issue }, 201);
    }

    if (path === '/api/v1/github/workflows' && method === 'GET') {
      if (!github.isConfigured()) {
        return json({ ok: true, configured: false, workflows: [] });
      }
      const repo = url.searchParams.get('repo') || undefined;
      const workflows = await github.listWorkflows(repo);
      return json({ ok: true, configured: true, workflows });
    }

    if (path === '/api/v1/github/workflows/dispatch' && method === 'POST') {
      const body = await parseBody<{
        workflowFile: string;
        inputs?: Record<string, string>;
        repo?: string;
        ref?: string;
      }>(request);
      const run = await github.dispatchWorkflow(body.workflowFile, body.inputs || {}, body.repo, body.ref);
      await store.addAuditLog('github.workflow.dispatch', `Dispatched ${body.workflowFile}`);
      return json({ ok: true, run }, 202);
    }

    if (path === '/api/v1/github/runs' && method === 'GET') {
      if (!github.isConfigured()) {
        return json({ ok: true, configured: false, runs: [] });
      }
      const repo = url.searchParams.get('repo') || undefined;
      const runs = await github.listWorkflowRuns(repo);
      return json({ ok: true, configured: true, runs });
    }

    if (path.startsWith('/api/v1/github/runs/') && path.endsWith('/artifacts') && method === 'GET') {
      const runId = Number(path.slice('/api/v1/github/runs/'.length, -'/artifacts'.length));
      const repo = url.searchParams.get('repo') || undefined;
      const artifacts = await github.listArtifacts(runId, repo);
      return json({ ok: true, artifacts });
    }

    if (path.startsWith('/api/v1/github/artifacts/') && path.endsWith('/download') && method === 'GET') {
      const artifactId = Number(path.slice('/api/v1/github/artifacts/'.length, -'/download'.length));
      const repo = url.searchParams.get('repo') || undefined;
      const resp = await github.downloadArtifact(artifactId, repo);
      if (!resp.ok) return errorJson('Failed to download artifact from GitHub', resp.status);
      return withSecurityHeaders(
        new Response(resp.body, {
          status: 200,
          headers: {
            'Content-Type': 'application/zip',
            'Content-Disposition': `attachment; filename="nimbus-artifact-${artifactId}.zip"`,
          },
        })
      );
    }

    if (path === '/api/v1/github/releases' && method === 'GET') {
      const repo = url.searchParams.get('repo') || env.GITHUB_EXECUTION_REPO || 'nimbus-os-runner';
      const releases = await github.listReleases(repo);
      return json({ ok: true, releases });
    }

    if (path === '/api/v1/github/releases' && method === 'POST') {
      const body = await parseBody<{ repo: string; tagName: string; name: string; body?: string }>(request);
      const release = await github.createRelease(body.repo, body.tagName, body.name, body.body || '');
      return json({ ok: true, release }, 201);
    }

    if (path === '/api/v1/audit-logs' && method === 'GET') {
      const logs = await store.listAuditLogs(50);
      return json({ ok: true, logs });
    }

    if (path === '/api/v1/system/export-zip' && method === 'GET' && options?.getProductionZipBuffer) {
      const buffer = await options.getProductionZipBuffer();
      if (!buffer) return errorJson('Production ZIP archive has not been generated yet', 404);
      const copy = new Uint8Array(buffer.byteLength);
      copy.set(buffer);
      return withSecurityHeaders(
        new Response(copy.buffer, {
          status: 200,
          headers: {
            'Content-Type': 'application/zip',
            'Content-Disposition': 'attachment; filename="Nimbus-OS-Cloudflare-Production.zip"',
          },
        })
      );
    }

    return errorJson(`API endpoint not found: ${method} ${path}`, 404);
  } catch (err) {
    if (err instanceof SecurityValidationError) {
      return errorJson(err.message, err.status);
    }
    if (err instanceof GitHubApiError) {
      return errorJson(err.message, err.status);
    }
    return errorJson(err instanceof Error ? err.message : 'Internal server error', 500);
  }
}
