import React, { useCallback, useEffect, useState } from 'react';
import {
  FileText,
  FolderGit2,
  GitBranch,
  GitCommit,
  GitPullRequest,
  Play,
  Plus,
  RefreshCw,
  ShieldAlert,
  Tag,
  Trash2,
} from 'lucide-react';
import { nimbusApi } from '../../os/api.ts';
import { useOS } from '../../os/OSContext.tsx';

type TabId = 'repos' | 'files' | 'commits' | 'pulls' | 'issues' | 'workflows' | 'releases';

export const GitManagerApp: React.FC = () => {
  const { githubStatus, refreshGitHubStatus, addNotification } = useOS();
  const [tab, setTab] = useState<TabId>('repos');
  const [repos, setRepos] = useState<Array<{ name: string; private: boolean; default_branch: string; description?: string }>>([]);
  const [selectedRepo, setSelectedRepo] = useState('');
  const [branches, setBranches] = useState<Array<{ name: string; commit: { sha: string } }>>([]);
  const [selectedBranch, setSelectedBranch] = useState('main');
  const [contents, setContents] = useState<Array<{ name: string; path: string; type: string; sha: string }>>([]);
  const [commits, setCommits] = useState<Array<{ sha: string; commit: { message: string; author: { name: string; date: string } } }>>([]);
  const [pulls, setPulls] = useState<Array<{ number: number; title: string; state: string; head: { ref: string }; base: { ref: string } }>>([]);
  const [issues, setIssues] = useState<Array<{ number: number; title: string; state: string }>>([]);
  const [workflows, setWorkflows] = useState<Array<{ id: number; name: string; path: string; state: string }>>([]);
  const [runs, setRuns] = useState<Array<{ id: number; name: string; status: string; conclusion: string | null }>>([]);
  const [releases, setReleases] = useState<Array<{ id: number; tag_name: string; name: string }>>([]);

  const [newRepoName, setNewRepoName] = useState('');
  const [newIssueTitle, setNewIssueTitle] = useState('');
  const [newBranchName, setNewBranchName] = useState('');
  const [loading, setLoading] = useState(false);

  const loadRepos = useCallback(async () => {
    setLoading(true);
    try {
      const res = await nimbusApi.listRepos();
      const list = res.repositories as typeof repos;
      setRepos(list);
      if (!selectedRepo && list.length > 0) {
        setSelectedRepo(githubStatus?.executionRepo || list[0].name);
      }
    } catch {
      // handled by status banner
    } finally {
      setLoading(false);
    }
  }, [selectedRepo, githubStatus?.executionRepo]);

  useEffect(() => {
    refreshGitHubStatus();
    if (githubStatus?.configured) loadRepos();
  }, [githubStatus?.configured, refreshGitHubStatus, loadRepos]);

  useEffect(() => {
    if (!githubStatus?.configured || !selectedRepo) return;
    (async () => {
      try {
        if (tab === 'files') {
          const [bRes, cRes] = await Promise.all([
            nimbusApi.listBranches(selectedRepo),
            nimbusApi.getRepoContents(selectedRepo, '', selectedBranch),
          ]);
          setBranches(bRes.branches as typeof branches);
          setContents(Array.isArray(cRes.contents) ? (cRes.contents as typeof contents) : []);
        } else if (tab === 'commits') {
          const res = await nimbusApi.listCommits(selectedRepo, selectedBranch);
          setCommits(res.commits as typeof commits);
        } else if (tab === 'pulls') {
          const res = await nimbusApi.listPulls(selectedRepo);
          setPulls(res.pulls as typeof pulls);
        } else if (tab === 'issues') {
          const res = await nimbusApi.listIssues(selectedRepo);
          setIssues(res.issues as typeof issues);
        } else if (tab === 'workflows') {
          const [wRes, rRes] = await Promise.all([
            nimbusApi.listWorkflows(selectedRepo),
            nimbusApi.listRuns(selectedRepo),
          ]);
          setWorkflows(wRes.workflows as typeof workflows);
          setRuns(rRes.runs as typeof runs);
        } else if (tab === 'releases') {
          const res = await nimbusApi.listReleases(selectedRepo);
          setReleases(res.releases as typeof releases);
        }
      } catch (err) {
        addNotification({
          title: 'GitHub API Error',
          message: err instanceof Error ? err.message : 'Request failed',
          severity: 'error',
        });
      }
    })();
  }, [tab, selectedRepo, selectedBranch, githubStatus?.configured, addNotification]);

  const handleCreateRepo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRepoName.trim()) return;
    await nimbusApi.createRepo(newRepoName.trim(), 'Created from Nimbus OS Git Manager', true);
    setNewRepoName('');
    await loadRepos();
    addNotification({ title: 'Repository Created', message: newRepoName.trim(), severity: 'success' });
  };

  const handleDeleteRepo = async (name: string) => {
    await nimbusApi.deleteRepo(name);
    if (selectedRepo === name) setSelectedRepo('');
    await loadRepos();
    addNotification({ title: 'Repository Deleted', message: name, severity: 'warning' });
  };

  if (!githubStatus?.configured) {
    return (
      <div className="h-full p-6 overflow-y-auto bg-white dark:bg-slate-950 text-xs flex items-center justify-center">
        <div className="max-w-lg w-full rounded-xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
          <div className="flex items-center gap-2.5 text-amber-600 dark:text-amber-400">
            <ShieldAlert className="w-5 h-5" />
            <h2 className="text-base font-semibold font-display">GitHub Token Configured Server-Side Only</h2>
          </div>
          <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
            For security, Nimbus OS never accepts or stores GitHub credentials in browser JavaScript or local storage. Configure your fine-grained Personal Access Token as a server environment variable or Cloudflare Worker secret.
          </p>
          <div className="p-3 rounded-lg bg-slate-950 text-slate-200 font-mono text-[11px] space-y-1">
            <div># Cloudflare Worker Secret</div>
            <div>npx wrangler secret put GITHUB_TOKEN</div>
            <div className="pt-1 text-slate-400"># Set in wrangler.toml [vars] or .env</div>
            <div>GITHUB_OWNER=your-github-username</div>
            <div>GITHUB_EXECUTION_REPO=nimbus-os-runner</div>
          </div>
          <button
            type="button"
            onClick={refreshGitHubStatus}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-sky-600 text-white font-medium hover:bg-sky-700"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Re-check Connection</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-white dark:bg-slate-950 text-xs">
      {/* Header */}
      <div className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900">
        <div className="flex items-center gap-2">
          <FolderGit2 className="w-4 h-4 text-amber-500" />
          <span className="font-semibold font-display">{githubStatus.authenticatedUser}</span>
          <select
            value={selectedRepo}
            onChange={(e) => setSelectedRepo(e.target.value)}
            className="px-2 py-1 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 font-mono"
          >
            {repos.map((r) => (
              <option key={r.name} value={r.name}>{r.name}</option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1 overflow-x-auto">
          {(
            [
              ['repos', 'Repositories'],
              ['files', 'Files & Branches'],
              ['commits', 'Commits'],
              ['pulls', 'Pull Requests'],
              ['issues', 'Issues'],
              ['workflows', 'Actions'],
              ['releases', 'Releases'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-2.5 py-1 rounded font-medium whitespace-nowrap ${
                tab === id
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {tab === 'repos' && (
          <>
            <form onSubmit={handleCreateRepo} className="flex items-center gap-2">
              <input
                type="text"
                value={newRepoName}
                onChange={(e) => setNewRepoName(e.target.value)}
                placeholder="New private repository name..."
                className="flex-1 max-w-xs px-3 py-1.5 rounded border border-slate-200 dark:border-slate-800 bg-transparent"
              />
              <button type="submit" className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-sky-600 text-white font-medium">
                <Plus className="w-3.5 h-3.5" /> Create Private Repo
              </button>
            </form>
            {loading ? (
              <div className="text-slate-500">Loading repositories...</div>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
                {repos.map((r) => (
                  <div key={r.name} className="p-3 flex items-center justify-between gap-3">
                    <div>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedRepo(r.name);
                          setSelectedBranch(r.default_branch || 'main');
                          setTab('files');
                        }}
                        className="font-semibold hover:underline text-left"
                      >
                        {r.name}
                      </button>
                      <div className="text-[11px] text-slate-500">
                        {r.private ? 'Private' : 'Public'} · Default branch: {r.default_branch}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteRepo(r.name)}
                      className="p-1.5 rounded text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      title="Delete Repository"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {tab === 'files' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <GitBranch className="w-4 h-4 text-slate-400" />
              <select
                value={selectedBranch}
                onChange={(e) => setSelectedBranch(e.target.value)}
                className="px-2 py-1 rounded border border-slate-200 dark:border-slate-800 bg-transparent font-mono"
              >
                {branches.map((b) => (
                  <option key={b.name} value={b.name}>{b.name}</option>
                ))}
              </select>
              <input
                type="text"
                value={newBranchName}
                onChange={(e) => setNewBranchName(e.target.value)}
                placeholder="New branch..."
                className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-800 bg-transparent"
              />
              <button
                type="button"
                onClick={async () => {
                  const baseSha = branches.find((b) => b.name === selectedBranch)?.commit.sha;
                  if (baseSha && newBranchName.trim()) {
                    await nimbusApi.createBranch(selectedRepo, newBranchName.trim(), baseSha);
                    setNewBranchName('');
                    const bRes = await nimbusApi.listBranches(selectedRepo);
                    setBranches(bRes.branches as typeof branches);
                  }
                }}
                className="px-2.5 py-1 rounded bg-slate-800 text-white"
              >
                Create Branch
              </button>
            </div>
            <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
              {contents.map((c) => (
                <div key={c.path} className="px-3 py-2 flex items-center justify-between font-mono text-[11px]">
                  <span className="flex items-center gap-2">
                    <FileText className="w-3.5 h-3.5 text-slate-400" />
                    {c.path}
                  </span>
                  <span className="text-slate-500">{c.type}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'commits' && (
          <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
            {commits.map((c) => (
              <div key={c.sha} className="p-3 flex items-center justify-between gap-4">
                <div className="flex items-center gap-2 min-w-0">
                  <GitCommit className="w-4 h-4 text-sky-500 shrink-0" />
                  <span className="truncate font-medium">{c.commit.message}</span>
                </div>
                <span className="font-mono text-[11px] text-slate-500 shrink-0">{c.sha.slice(0, 7)}</span>
              </div>
            ))}
          </div>
        )}

        {tab === 'pulls' && (
          <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
            {pulls.length === 0 ? (
              <div className="p-4 text-slate-500">No pull requests found.</div>
            ) : (
              pulls.map((p) => (
                <div key={p.number} className="p-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <GitPullRequest className="w-4 h-4 text-emerald-500" />
                    <span className="font-medium">#{p.number} {p.title}</span>
                  </div>
                  <span className="font-mono text-[11px] text-slate-500">{p.head.ref} → {p.base.ref} · {p.state}</span>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'issues' && (
          <div className="space-y-3">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newIssueTitle.trim()) return;
                await nimbusApi.createIssue(selectedRepo, newIssueTitle.trim());
                setNewIssueTitle('');
                const res = await nimbusApi.listIssues(selectedRepo);
                setIssues(res.issues as typeof issues);
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={newIssueTitle}
                onChange={(e) => setNewIssueTitle(e.target.value)}
                placeholder="New issue title..."
                className="flex-1 max-w-sm px-3 py-1.5 rounded border border-slate-200 dark:border-slate-800 bg-transparent"
              />
              <button type="submit" className="px-3 py-1.5 rounded bg-sky-600 text-white font-medium">Create Issue</button>
            </form>
            <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
              {issues.map((i) => (
                <div key={i.number} className="p-3 flex items-center justify-between">
                  <span className="font-medium">#{i.number} {i.title}</span>
                  <span className="font-mono text-[11px] text-slate-500">{i.state}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'workflows' && (
          <div className="space-y-4">
            <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
              {workflows.map((w) => (
                <div key={w.id} className="p-3 flex items-center justify-between">
                  <div>
                    <div className="font-medium">{w.name}</div>
                    <div className="font-mono text-[11px] text-slate-500">{w.path}</div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const file = w.path.split('/').pop() || '';
                      await nimbusApi.dispatchWorkflow(file, { job_id: `manual-${Date.now()}` }, selectedRepo);
                      addNotification({ title: 'Workflow Dispatched', message: w.name, severity: 'success' });
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-sky-600 text-white"
                  >
                    <Play className="w-3 h-3" /> Dispatch
                  </button>
                </div>
              ))}
            </div>
            <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
              {runs.map((r) => (
                <div key={r.id} className="p-3 flex items-center justify-between font-mono text-[11px]">
                  <span>#{r.id} {r.name}</span>
                  <span>{r.status} {r.conclusion ? `· ${r.conclusion}` : ''}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'releases' && (
          <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
            {releases.length === 0 ? (
              <div className="p-4 text-slate-500">No releases published yet.</div>
            ) : (
              releases.map((rel) => (
                <div key={rel.id} className="p-3 flex items-center gap-2">
                  <Tag className="w-4 h-4 text-sky-500" />
                  <span className="font-mono">{rel.tag_name}</span>
                  <span className="font-medium">{rel.name}</span>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};
