import { validateGitRef, validateRepoName } from '../shared/security.ts';
import type { GitHubConnectionStatus } from '../shared/types.ts';
import type { WorkerEnv } from './cf-access.ts';

export class GitHubApiError extends Error {
  status: number;
  constructor(message: string, status = 502) {
    super(message);
    this.name = 'GitHubApiError';
    this.status = status;
  }
}

export class GitHubClient {
  private readonly token: string;
  private readonly owner: string;
  private readonly executionRepo: string;
  private readonly defaultBranch: string;

  constructor(env: WorkerEnv) {
    this.token = (env.GITHUB_TOKEN || '').trim();
    this.owner = (env.GITHUB_OWNER || '').trim();
    this.executionRepo = (env.GITHUB_EXECUTION_REPO || 'nimbus-os-runner').trim();
    this.defaultBranch = (env.GITHUB_DEFAULT_BRANCH || 'main').trim();
  }

  isConfigured(): boolean {
    return (
      this.token.length > 0 &&
      this.owner.length > 0 &&
      !this.owner.includes('YOUR_GITHUB_USERNAME')
    );
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<{ data: T; headers: Headers }> {
    if (!this.token) {
      throw new GitHubApiError('GITHUB_TOKEN is not configured on the server.', 503);
    }
    const resp = await fetch(`https://api.github.com${path}`, {
      ...init,
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${this.token}`,
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'Nimbus-OS-Worker/1.0',
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...(init.headers || {}),
      },
    });

    if (resp.status === 204) {
      return { data: undefined as T, headers: resp.headers };
    }

    const text = await resp.text();
    let parsed: unknown = null;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      parsed = text;
    }

    if (!resp.ok) {
      const msg =
        parsed && typeof parsed === 'object' && 'message' in parsed
          ? String((parsed as { message: unknown }).message)
          : `GitHub API error (${resp.status})`;
      throw new GitHubApiError(msg, resp.status);
    }
    return { data: parsed as T, headers: resp.headers };
  }

  async getStatus(): Promise<GitHubConnectionStatus> {
    if (!this.isConfigured()) {
      return {
        configured: false,
        owner: this.owner,
        executionRepo: this.executionRepo,
        defaultBranch: this.defaultBranch,
      };
    }
    try {
      const { data, headers } = await this.request<{ login: string }>('/user');
      const remaining = Number(headers.get('x-ratelimit-remaining') ?? 0);
      return {
        configured: true,
        owner: this.owner,
        executionRepo: this.executionRepo,
        defaultBranch: this.defaultBranch,
        authenticatedUser: data.login,
        rateLimitRemaining: Number.isFinite(remaining) ? remaining : undefined,
      };
    } catch (err) {
      return {
        configured: false,
        owner: this.owner,
        executionRepo: this.executionRepo,
        defaultBranch: this.defaultBranch,
        error: err instanceof Error ? err.message : 'GitHub verification failed',
      };
    }
  }

  async listRepositories() {
    const { data } = await this.request<unknown[]>('/user/repos?sort=updated&per_page=50&affiliation=owner');
    return data;
  }

  async createRepository(name: string, description: string, isPrivate = true) {
    const safeName = validateRepoName(name);
    const { data } = await this.request<unknown>('/user/repos', {
      method: 'POST',
      body: JSON.stringify({
        name: safeName,
        description,
        private: isPrivate,
        auto_init: true,
      }),
    });
    return data;
  }

  async deleteRepository(name: string) {
    const safeName = validateRepoName(name);
    await this.request(`/repos/${encodeURIComponent(this.owner)}/${encodeURIComponent(safeName)}`, {
      method: 'DELETE',
    });
    return { deleted: true, repository: safeName };
  }

  async getContents(repo: string, filePath = '', ref?: string) {
    const safeRepo = validateRepoName(repo);
    const cleanPath = filePath.replace(/^\/+/, '');
    const query = ref ? `?ref=${encodeURIComponent(validateGitRef(ref))}` : '';
    const { data } = await this.request<unknown>(
      `/repos/${encodeURIComponent(this.owner)}/${encodeURIComponent(safeRepo)}/contents/${cleanPath}${query}`
    );
    return data;
  }

  async putFile(params: {
    repo: string;
    filePath: string;
    contentBase64: string;
    message: string;
    branch?: string;
    sha?: string;
  }) {
    const safeRepo = validateRepoName(params.repo);
    const cleanPath = params.filePath.replace(/^\/+/, '');
    const { data } = await this.request<unknown>(
      `/repos/${encodeURIComponent(this.owner)}/${encodeURIComponent(safeRepo)}/contents/${cleanPath}`,
      {
        method: 'PUT',
        body: JSON.stringify({
          message: params.message || `Update ${cleanPath} from Nimbus OS`,
          content: params.contentBase64,
          branch: params.branch ? validateGitRef(params.branch) : this.defaultBranch,
          ...(params.sha ? { sha: params.sha } : {}),
        }),
      }
    );
    return data;
  }

  async deleteFile(params: { repo: string; filePath: string; sha: string; message: string; branch?: string }) {
    const safeRepo = validateRepoName(params.repo);
    const cleanPath = params.filePath.replace(/^\/+/, '');
    const { data } = await this.request<unknown>(
      `/repos/${encodeURIComponent(this.owner)}/${encodeURIComponent(safeRepo)}/contents/${cleanPath}`,
      {
        method: 'DELETE',
        body: JSON.stringify({
          message: params.message || `Delete ${cleanPath} from Nimbus OS`,
          sha: params.sha,
          branch: params.branch ? validateGitRef(params.branch) : this.defaultBranch,
        }),
      }
    );
    return data;
  }

  async listBranches(repo: string) {
    const safeRepo = validateRepoName(repo);
    const { data } = await this.request<unknown[]>(
      `/repos/${encodeURIComponent(this.owner)}/${encodeURIComponent(safeRepo)}/branches?per_page=50`
    );
    return data;
  }

  async createBranch(repo: string, newBranch: string, fromSha: string) {
    const safeRepo = validateRepoName(repo);
    const safeBranch = validateGitRef(newBranch);
    const { data } = await this.request<unknown>(
      `/repos/${encodeURIComponent(this.owner)}/${encodeURIComponent(safeRepo)}/git/refs`,
      {
        method: 'POST',
        body: JSON.stringify({
          ref: `refs/heads/${safeBranch}`,
          sha: fromSha,
        }),
      }
    );
    return data;
  }

  async listCommits(repo: string, branch?: string) {
    const safeRepo = validateRepoName(repo);
    const query = branch ? `&sha=${encodeURIComponent(validateGitRef(branch))}` : '';
    const { data } = await this.request<unknown[]>(
      `/repos/${encodeURIComponent(this.owner)}/${encodeURIComponent(safeRepo)}/commits?per_page=30${query}`
    );
    return data;
  }

  async listPullRequests(repo: string) {
    const safeRepo = validateRepoName(repo);
    const { data } = await this.request<unknown[]>(
      `/repos/${encodeURIComponent(this.owner)}/${encodeURIComponent(safeRepo)}/pulls?state=all&per_page=30`
    );
    return data;
  }

  async createPullRequest(repo: string, title: string, head: string, base: string, bodyText: string) {
    const safeRepo = validateRepoName(repo);
    const { data } = await this.request<unknown>(
      `/repos/${encodeURIComponent(this.owner)}/${encodeURIComponent(safeRepo)}/pulls`,
      {
        method: 'POST',
        body: JSON.stringify({
          title,
          head: validateGitRef(head),
          base: validateGitRef(base),
          body: bodyText,
        }),
      }
    );
    return data;
  }

  async listIssues(repo: string) {
    const safeRepo = validateRepoName(repo);
    const { data } = await this.request<unknown[]>(
      `/repos/${encodeURIComponent(this.owner)}/${encodeURIComponent(safeRepo)}/issues?state=all&per_page=30`
    );
    return data;
  }

  async createIssue(repo: string, title: string, bodyText: string) {
    const safeRepo = validateRepoName(repo);
    const { data } = await this.request<unknown>(
      `/repos/${encodeURIComponent(this.owner)}/${encodeURIComponent(safeRepo)}/issues`,
      {
        method: 'POST',
        body: JSON.stringify({ title, body: bodyText }),
      }
    );
    return data;
  }

  async listWorkflows(repo?: string) {
    const safeRepo = validateRepoName(repo || this.executionRepo);
    const { data } = await this.request<{ workflows: unknown[] }>(
      `/repos/${encodeURIComponent(this.owner)}/${encodeURIComponent(safeRepo)}/actions/workflows`
    );
    return data.workflows ?? [];
  }

  async dispatchWorkflow(workflowFile: string, inputs: Record<string, string>, repo?: string, ref?: string) {
    const safeRepo = validateRepoName(repo || this.executionRepo);
    const safeRef = validateGitRef(ref || this.defaultBranch);
    await this.request(
      `/repos/${encodeURIComponent(this.owner)}/${encodeURIComponent(safeRepo)}/actions/workflows/${encodeURIComponent(workflowFile)}/dispatches`,
      {
        method: 'POST',
        body: JSON.stringify({ ref: safeRef, inputs }),
      }
    );
    // Retrieve the latest run to correlate run ID
    const { data } = await this.request<{ workflow_runs: Array<{ id: number; status: string; html_url: string }> }>(
      `/repos/${encodeURIComponent(this.owner)}/${encodeURIComponent(safeRepo)}/actions/runs?per_page=5`
    );
    return data.workflow_runs?.[0] ?? null;
  }

  async listWorkflowRuns(repo?: string) {
    const safeRepo = validateRepoName(repo || this.executionRepo);
    const { data } = await this.request<{ workflow_runs: unknown[] }>(
      `/repos/${encodeURIComponent(this.owner)}/${encodeURIComponent(safeRepo)}/actions/runs?per_page=25`
    );
    return data.workflow_runs ?? [];
  }

  async getWorkflowRun(runId: number, repo?: string) {
    const safeRepo = validateRepoName(repo || this.executionRepo);
    const { data } = await this.request<{
      id: number;
      status: string;
      conclusion: string | null;
      html_url: string;
      updated_at: string;
    }>(`/repos/${encodeURIComponent(this.owner)}/${encodeURIComponent(safeRepo)}/actions/runs/${runId}`);
    return data;
  }

  async cancelWorkflowRun(runId: number, repo?: string) {
    const safeRepo = validateRepoName(repo || this.executionRepo);
    await this.request(
      `/repos/${encodeURIComponent(this.owner)}/${encodeURIComponent(safeRepo)}/actions/runs/${runId}/cancel`,
      { method: 'POST' }
    );
    return { cancelled: true, runId };
  }

  async listArtifacts(runId: number, repo?: string) {
    const safeRepo = validateRepoName(repo || this.executionRepo);
    const { data } = await this.request<{ artifacts: unknown[] }>(
      `/repos/${encodeURIComponent(this.owner)}/${encodeURIComponent(safeRepo)}/actions/runs/${runId}/artifacts`
    );
    return data.artifacts ?? [];
  }

  async downloadArtifact(artifactId: number, repo?: string): Promise<Response> {
    const safeRepo = validateRepoName(repo || this.executionRepo);
    return fetch(
      `https://api.github.com/repos/${encodeURIComponent(this.owner)}/${encodeURIComponent(safeRepo)}/actions/artifacts/${artifactId}/zip`,
      {
        headers: {
          Accept: 'application/vnd.github+json',
          Authorization: `Bearer ${this.token}`,
          'X-GitHub-Api-Version': '2022-11-28',
          'User-Agent': 'Nimbus-OS-Worker/1.0',
        },
      }
    );
  }

  async listReleases(repo: string) {
    const safeRepo = validateRepoName(repo);
    const { data } = await this.request<unknown[]>(
      `/repos/${encodeURIComponent(this.owner)}/${encodeURIComponent(safeRepo)}/releases?per_page=20`
    );
    return data;
  }

  async createRelease(repo: string, tagName: string, name: string, bodyText: string) {
    const safeRepo = validateRepoName(repo);
    const { data } = await this.request<unknown>(
      `/repos/${encodeURIComponent(this.owner)}/${encodeURIComponent(safeRepo)}/releases`,
      {
        method: 'POST',
        body: JSON.stringify({
          tag_name: tagName,
          name,
          body: bodyText,
          draft: false,
          prerelease: false,
        }),
      }
    );
    return data;
  }

  async listDeployments(repo: string) {
    const safeRepo = validateRepoName(repo);
    const { data } = await this.request<unknown[]>(
      `/repos/${encodeURIComponent(this.owner)}/${encodeURIComponent(safeRepo)}/deployments?per_page=20`
    );
    return data;
  }
}
