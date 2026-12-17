import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Editor, { type OnMount } from '@monaco-editor/react';
import JSZip from 'jszip';
import {
  CheckCircle2,
  Download,
  FileCode2,
  FilePlus,
  FlaskConical,
  FolderOpen,
  GitBranch,
  Hammer,
  Play,
  Save,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type { ExecutionJob, VirtualFile, WorkflowType } from '../../../shared/types.ts';
import { nimbusApi } from '../../os/api.ts';
import { useOS } from '../../os/OSContext.tsx';

function detectMonacoLanguage(filename: string): string {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.ts') || lower.endsWith('.tsx')) return 'typescript';
  if (lower.endsWith('.js') || lower.endsWith('.jsx')) return 'javascript';
  if (lower.endsWith('.py')) return 'python';
  if (lower.endsWith('.java')) return 'java';
  if (lower.endsWith('.kt') || lower.endsWith('.kts')) return 'kotlin';
  if (lower.endsWith('.cpp') || lower.endsWith('.cc') || lower.endsWith('.hpp')) return 'cpp';
  if (lower.endsWith('.c') || lower.endsWith('.h')) return 'c';
  if (lower.endsWith('.html')) return 'html';
  if (lower.endsWith('.css')) return 'css';
  if (lower.endsWith('.json')) return 'json';
  if (lower.endsWith('.yaml') || lower.endsWith('.yml')) return 'yaml';
  if (lower.endsWith('.md')) return 'markdown';
  if (lower.endsWith('.sql')) return 'sql';
  if (lower.endsWith('.sh') || lower.endsWith('.bash')) return 'shell';
  if (lower.endsWith('.xml')) return 'xml';
  return 'plaintext';
}

function inferWorkflowForFile(filename: string): WorkflowType {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.py')) return 'python-execution';
  if (lower.endsWith('.js') || lower.endsWith('.ts') || lower === 'package.json') return 'node-execution';
  if (lower.endsWith('.java')) return 'java-execution';
  if (lower.endsWith('.kt') || lower.endsWith('.kts')) return 'kotlin-execution';
  if (lower.endsWith('.cpp') || lower.endsWith('.c')) return 'cpp-execution';
  return 'general-execution';
}

interface OpenTab {
  path: string;
  name: string;
  content: string;
  savedContent: string;
  language: string;
}

export const CodeStudioApp: React.FC<{ launchPayload?: Record<string, unknown> }> = ({ launchPayload }) => {
  const { settings, openApp, refreshJobs, addNotification, recordDownload } = useOS();
  const [allFiles, setAllFiles] = useState<VirtualFile[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [openTabs, setOpenTabs] = useState<OpenTab[]>([]);
  const [activePath, setActivePath] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [running, setRunning] = useState(false);
  const [lastJob, setLastJob] = useState<ExecutionJob | null>(null);
  const [saveAsModal, setSaveAsModal] = useState(false);
  const [saveAsPath, setSaveAsPath] = useState('/home/owner/Projects/untitled.ts');
  const [newFileModal, setNewFileModal] = useState(false);
  const [newFilePath, setNewFilePath] = useState('/home/owner/Projects/script.py');
  const editorRef = useRef<Parameters<OnMount>[0] | null>(null);

  const loadWorkspaceFiles = useCallback(async () => {
    const res = await nimbusApi.listFiles();
    setAllFiles(res.files);
  }, []);

  const openFileInEditor = useCallback(
    async (filePath: string) => {
      const existing = openTabs.find((t) => t.path === filePath);
      if (existing) {
        setActivePath(filePath);
        return;
      }
      try {
        const res = await nimbusApi.readFile(filePath);
        const content = res.file.content_preview ?? '';
        const nextTab: OpenTab = {
          path: res.file.path,
          name: res.file.name,
          content,
          savedContent: content,
          language: detectMonacoLanguage(res.file.name),
        };
        setOpenTabs((prev) => [...prev, nextTab]);
        setActivePath(res.file.path);
      } catch (err) {
        addNotification({
          title: 'Could not open file',
          message: err instanceof Error ? err.message : 'Read error',
          severity: 'error',
        });
      }
    },
    [openTabs, addNotification]
  );

  useEffect(() => {
    loadWorkspaceFiles().then(() => {
      if (typeof launchPayload?.filePath === 'string') {
        openFileInEditor(launchPayload.filePath);
      } else if (!activePath) {
        openFileInEditor('/home/owner/Projects/telemetry-analyzer/main.py');
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (typeof launchPayload?.filePath === 'string') {
      openFileInEditor(launchPayload.filePath);
    }
  }, [launchPayload?.filePath, openFileInEditor]);

  const activeTab = openTabs.find((t) => t.path === activePath) ?? null;

  const projectFiles = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return allFiles.filter((f) => {
      if (f.type !== 'file') return false;
      if (!q) return f.path.startsWith('/home/owner/Projects') || f.path.startsWith('/home/owner/Android');
      return (
        f.name.toLowerCase().includes(q) ||
        f.path.toLowerCase().includes(q) ||
        (f.content_preview || '').toLowerCase().includes(q)
      );
    });
  }, [allFiles, searchTerm]);

  const handleSave = async () => {
    if (!activeTab) return;
    setSaving(true);
    try {
      await nimbusApi.saveFile(activeTab.path, activeTab.content);
      setOpenTabs((prev) =>
        prev.map((t) => (t.path === activeTab.path ? { ...t, savedContent: t.content } : t))
      );
      await loadWorkspaceFiles();
      addNotification({ title: 'Saved', message: activeTab.path, severity: 'success' });
    } catch (err) {
      addNotification({
        title: 'Save failed',
        message: err instanceof Error ? err.message : 'Error saving file',
        severity: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAs = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTab) return;
    try {
      const res = await nimbusApi.createFile({
        path: saveAsPath.trim(),
        type: 'file',
        content: activeTab.content,
      });
      setSaveAsModal(false);
      await loadWorkspaceFiles();
      setOpenTabs((prev) => [
        ...prev,
        {
          path: res.file.path,
          name: res.file.name,
          content: activeTab.content,
          savedContent: activeTab.content,
          language: detectMonacoLanguage(res.file.name),
        },
      ]);
      setActivePath(res.file.path);
    } catch (err) {
      addNotification({
        title: 'Save As failed',
        message: err instanceof Error ? err.message : 'Invalid path',
        severity: 'error',
      });
    }
  };

  const handleCreateNewFile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await nimbusApi.createFile({
        path: newFilePath.trim(),
        type: 'file',
        content: '// Created in Nimbus Code Studio\n',
      });
      setNewFileModal(false);
      await loadWorkspaceFiles();
      await openFileInEditor(res.file.path);
    } catch (err) {
      addNotification({
        title: 'Create failed',
        message: err instanceof Error ? err.message : 'Invalid path',
        severity: 'error',
      });
    }
  };

  const handleRunOrTest = async (mode: 'build' | 'run' | 'test') => {
    if (!activeTab) return;
    setRunning(true);
    try {
      if (activeTab.content !== activeTab.savedContent) {
        await nimbusApi.saveFile(activeTab.path, activeTab.content);
        setOpenTabs((prev) =>
          prev.map((t) => (t.path === activeTab.path ? { ...t, savedContent: t.content } : t))
        );
      }
      const parentDir = activeTab.path.slice(0, activeTab.path.lastIndexOf('/'));
      const wf: WorkflowType = mode === 'test' ? 'project-test' : inferWorkflowForFile(activeTab.name);
      const res = await nimbusApi.submitExecution({
        workflow_type: wf,
        command: `${mode} ${activeTab.name}`,
        target_path: parentDir,
      });
      setLastJob(res.job);
      await refreshJobs();
    } catch (err) {
      addNotification({
        title: 'Execution failed',
        message: err instanceof Error ? err.message : 'Dispatch failed',
        severity: 'error',
      });
    } finally {
      setRunning(false);
    }
  };

  const handleDownloadProjectZip = async () => {
    const zip = new JSZip();
    const targetPrefix = activeTab
      ? activeTab.path.slice(0, activeTab.path.lastIndexOf('/'))
      : '/home/owner/Projects';
    const filesToPack = allFiles.filter(
      (f) => f.type === 'file' && f.path.startsWith(targetPrefix)
    );
    for (const f of filesToPack) {
      const rel = f.path.slice(targetPrefix.length + 1) || f.name;
      zip.file(rel, f.content_preview || '');
    }
    const blob = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'nimbus-project.zip';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    recordDownload({ name: 'nimbus-project.zip', source: targetPrefix, size: blob.size, status: 'completed' });
  };

  return (
    <div className="h-full flex flex-col bg-white dark:bg-slate-950 text-xs">
      {/* Top IDE Toolbar */}
      <div className="px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900">
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => setNewFileModal(true)}
            className="flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <FilePlus className="w-3.5 h-3.5" />
            <span>New</span>
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={!activeTab || saving}
            className="flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving...' : 'Save'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (activeTab) {
                setSaveAsPath(activeTab.path);
                setSaveAsModal(true);
              }
            }}
            disabled={!activeTab}
            className="px-2 py-1 rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
          >
            Save As
          </button>
          <button
            type="button"
            onClick={() => editorRef.current?.getAction('editor.action.formatDocument')?.run()}
            disabled={!activeTab}
            className="flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Format</span>
          </button>
          <button
            type="button"
            onClick={() => editorRef.current?.getAction('editor.action.startFindReplaceAction')?.run()}
            disabled={!activeTab}
            className="px-2 py-1 rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
          >
            Find & Replace
          </button>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => handleRunOrTest('build')}
            disabled={!activeTab || running}
            className="flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 text-white hover:bg-slate-700 disabled:opacity-40"
          >
            <Hammer className="w-3.5 h-3.5" />
            <span>Build</span>
          </button>
          <button
            type="button"
            onClick={() => handleRunOrTest('run')}
            disabled={!activeTab || running}
            className="flex items-center gap-1 px-2.5 py-1 rounded bg-sky-600 text-white hover:bg-sky-700 disabled:opacity-40"
          >
            <Play className="w-3.5 h-3.5" />
            <span>Run</span>
          </button>
          <button
            type="button"
            onClick={() => handleRunOrTest('test')}
            disabled={!activeTab || running}
            className="flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-40"
          >
            <FlaskConical className="w-3.5 h-3.5" />
            <span>Test</span>
          </button>
          <button
            type="button"
            onClick={() => openApp('git-manager')}
            className="flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <GitBranch className="w-3.5 h-3.5" />
            <span>Git</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadProjectZip}
            className="flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Download className="w-3.5 h-3.5" />
            <span>ZIP</span>
          </button>
        </div>
      </div>

      {/* Main Split: Explorer + Editor + Output */}
      <div className="flex-1 min-h-0 flex">
        {/* Explorer */}
        <aside className="hidden md:flex w-60 shrink-0 flex-col border-r border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40">
          <div className="p-2 border-b border-slate-200 dark:border-slate-800">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search across files..."
                className="w-full pl-7 pr-2 py-1 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 outline-none"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-1.5 space-y-0.5">
            {projectFiles.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => openFileInEditor(f.path)}
                className={`w-full flex items-center gap-2 px-2 py-1.5 rounded text-left transition-colors ${
                  activePath === f.path
                    ? 'bg-sky-600 text-white'
                    : 'hover:bg-slate-200/70 dark:hover:bg-slate-800'
                }`}
              >
                <FileCode2 className="w-3.5 h-3.5 shrink-0" />
                <div className="min-w-0">
                  <div className="truncate font-medium">{f.name}</div>
                  <div className={`text-[10px] font-mono truncate ${activePath === f.path ? 'text-sky-100' : 'text-slate-500'}`}>
                    {f.parent_path.replace('/home/owner/', '')}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </aside>

        {/* Editor + Output Stack */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Open File Tabs */}
          <div className="flex items-center overflow-x-auto border-b border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900/70">
            {openTabs.map((tab) => {
              const dirty = tab.content !== tab.savedContent;
              const isAct = tab.path === activePath;
              return (
                <div
                  key={tab.path}
                  onClick={() => setActivePath(tab.path)}
                  className={`flex items-center gap-2 px-3 py-1.5 border-r border-slate-200 dark:border-slate-800 cursor-pointer shrink-0 ${
                    isAct
                      ? 'bg-white dark:bg-slate-950 font-semibold text-sky-600 dark:text-sky-400'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-white/60 dark:hover:bg-slate-900'
                  }`}
                >
                  <span className="font-mono text-[11px]">
                    {tab.name}
                    {dirty ? ' *' : ''}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      const next = openTabs.filter((t) => t.path !== tab.path);
                      setOpenTabs(next);
                      if (activePath === tab.path) setActivePath(next[0]?.path ?? null);
                    }}
                    className="hover:text-rose-500"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              );
            })}
          </div>

          {/* Monaco Viewport */}
          <div className="flex-1 min-h-0">
            {activeTab ? (
              <Editor
                height="100%"
                language={activeTab.language}
                value={activeTab.content}
                theme={settings.theme === 'dark' ? 'vs-dark' : 'light'}
                onMount={(editor) => {
                  editorRef.current = editor;
                }}
                onChange={(val) => {
                  setOpenTabs((prev) =>
                    prev.map((t) => (t.path === activeTab.path ? { ...t, content: val ?? '' } : t))
                  );
                }}
                options={{
                  minimap: { enabled: false },
                  fontSize: 13,
                  fontFamily: "'JetBrains Mono', monospace",
                  lineNumbers: 'on',
                  autoIndent: 'full',
                  tabSize: 2,
                  wordWrap: 'on',
                  automaticLayout: true,
                }}
              />
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-slate-500 gap-2">
                <FolderOpen className="w-8 h-8 opacity-50" />
                <div>Select a file from the explorer to start coding.</div>
              </div>
            )}
          </div>

          {/* Execution Output Panel */}
          {lastJob && (
            <div className="h-44 border-t border-slate-200 dark:border-slate-800 bg-slate-950 text-slate-100 flex flex-col">
              <div className="px-3 py-1 flex items-center justify-between border-b border-slate-800 text-[11px]">
                <div className="flex items-center gap-2 font-mono">
                  <CheckCircle2 className={`w-3.5 h-3.5 ${lastJob.status === 'failed' ? 'text-rose-400' : 'text-emerald-400'}`} />
                  <span>{lastJob.workflow_type}</span>
                  <span className="text-slate-400">·</span>
                  <span>{lastJob.status}</span>
                </div>
                <button type="button" onClick={() => setLastJob(null)} className="text-slate-400 hover:text-white">
                  Close
                </button>
              </div>
              <pre className="flex-1 p-2.5 overflow-auto font-mono text-[11px] leading-relaxed whitespace-pre-wrap">
                {lastJob.logs}
                {lastJob.error_message ? `\nError: ${lastJob.error_message}` : ''}
              </pre>
            </div>
          )}
        </div>
      </div>

      {/* Modals */}
      {saveAsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form onSubmit={handleSaveAs} className="w-full max-w-md rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
            <h3 className="text-sm font-semibold font-display">Save File As</h3>
            <input
              autoFocus
              type="text"
              value={saveAsPath}
              onChange={(e) => setSaveAsPath(e.target.value)}
              className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-800 bg-transparent font-mono text-xs"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setSaveAsModal(false)} className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-800">Cancel</button>
              <button type="submit" className="px-3 py-1.5 rounded bg-sky-600 text-white font-medium">Save</button>
            </div>
          </form>
        </div>
      )}

      {newFileModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form onSubmit={handleCreateNewFile} className="w-full max-w-md rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
            <h3 className="text-sm font-semibold font-display">New Project File</h3>
            <input
              autoFocus
              type="text"
              value={newFilePath}
              onChange={(e) => setNewFilePath(e.target.value)}
              className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-800 bg-transparent font-mono text-xs"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setNewFileModal(false)} className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-800">Cancel</button>
              <button type="submit" className="px-3 py-1.5 rounded bg-sky-600 text-white font-medium">Create</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
