import React, { useEffect, useRef, useState } from 'react';
import { Terminal as XTerm } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import '@xterm/xterm/css/xterm.css';
import { Copy, Play, Plus, RefreshCw, Square, Trash2, X } from 'lucide-react';
import type { ExecutionJob, WorkflowType } from '../../../shared/types.ts';
import { nimbusApi } from '../../os/api.ts';
import { useOS } from '../../os/OSContext.tsx';

interface TerminalTab {
  id: string;
  title: string;
  cwd: string;
  history: string[];
}

export const TerminalApp: React.FC<{ launchPayload?: Record<string, unknown> }> = ({ launchPayload }) => {
  const { jobs, refreshJobs, githubStatus, addNotification } = useOS();
  const [tabs, setTabs] = useState<TerminalTab[]>([
    { id: 'tab-1', title: 'bash · runner', cwd: '/home/owner/Projects', history: [] },
  ]);
  const [activeTabId, setActiveTabId] = useState('tab-1');
  const [commandInput, setCommandInput] = useState('');
  const [workflowType, setWorkflowType] = useState<WorkflowType>('general-execution');
  const [selectedJob, setSelectedJob] = useState<ExecutionJob | null>(null);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [submitting, setSubmitting] = useState(false);

  const termContainerRef = useRef<HTMLDivElement | null>(null);
  const xtermRef = useRef<XTerm | null>(null);
  const fitRef = useRef<FitAddon | null>(null);
  const outputBufferRef = useRef<Record<string, string[]>>({ 'tab-1': [] });

  const activeTab = tabs.find((t) => t.id === activeTabId) ?? tabs[0];

  const writeLine = (tabId: string, line: string) => {
    outputBufferRef.current[tabId] = [...(outputBufferRef.current[tabId] || []), line];
    if (tabId === activeTabId && xtermRef.current) {
      xtermRef.current.writeln(line);
    }
  };

  useEffect(() => {
    if (!termContainerRef.current) return;
    const term = new XTerm({
      cursorBlink: false,
      fontFamily: "'JetBrains Mono', monospace",
      fontSize: 12,
      theme: {
        background: '#090d16',
        foreground: '#e2e8f0',
        cursor: '#38bdf8',
      },
      convertEol: true,
    });
    const fit = new FitAddon();
    term.loadAddon(fit);
    term.open(termContainerRef.current);
    fit.fit();

    xtermRef.current = term;
    fitRef.current = fit;

    term.writeln('\x1b[36mNimbus OS Job Terminal\x1b[0m — GitHub Actions Temporary Runner Interface');
    term.writeln('\x1b[90mNote: GitHub Actions provides temporary job runners, not a persistent interactive SSH daemon.\x1b[0m');
    term.writeln('\x1b[90mType `help` for local inspection commands or submit remote build/test workflows below.\x1b[0m');
    term.writeln('');

    const observer = new ResizeObserver(() => {
      try {
        fit.fit();
      } catch {
        // ignore resize errors when minimized
      }
    });
    observer.observe(termContainerRef.current);

    return () => {
      observer.disconnect();
      term.dispose();
    };
  }, []);

  // Rehydrate buffer when switching tabs
  useEffect(() => {
    if (!xtermRef.current) return;
    xtermRef.current.clear();
    const lines = outputBufferRef.current[activeTabId] || [];
    for (const l of lines) {
      xtermRef.current.writeln(l);
    }
  }, [activeTabId]);

  useEffect(() => {
    if (typeof launchPayload?.command === 'string') {
      setCommandInput(launchPayload.command);
    }
    if (typeof launchPayload?.workflowType === 'string') {
      setWorkflowType(launchPayload.workflowType as WorkflowType);
    }
  }, [launchPayload]);

  const executeCommand = async (raw: string) => {
    const cmd = raw.trim();
    if (!cmd) return;

    setTabs((prev) =>
      prev.map((t) => (t.id === activeTab.id ? { ...t, history: [cmd, ...t.history.slice(0, 49)] } : t))
    );
    setHistoryIndex(-1);
    setCommandInput('');
    writeLine(activeTab.id, `\x1b[32mowner@nimbus\x1b[0m:\x1b[34m${activeTab.cwd}\x1b[0m$ ${cmd}`);

    if (cmd === 'clear') {
      outputBufferRef.current[activeTab.id] = [];
      xtermRef.current?.clear();
      return;
    }

    if (cmd === 'help') {
      writeLine(activeTab.id, 'Built-in workspace commands:');
      writeLine(activeTab.id, '  pwd                 Print active virtual directory');
      writeLine(activeTab.id, '  ls [path]           List virtual files from D1');
      writeLine(activeTab.id, '  cat <file>          Print file contents');
      writeLine(activeTab.id, '  cd <path>           Change active virtual directory');
      writeLine(activeTab.id, '  clear               Clear terminal screen');
      writeLine(activeTab.id, '  <any remote task>   Dispatches selected workflow to GitHub Actions Engine');
      return;
    }

    if (cmd === 'pwd') {
      writeLine(activeTab.id, activeTab.cwd);
      return;
    }

    if (cmd.startsWith('cd ')) {
      const target = cmd.slice(3).trim();
      const next = target.startsWith('/') ? target : `${activeTab.cwd}/${target}`;
      if (!next.startsWith('/home/owner')) {
        writeLine(activeTab.id, '\x1b[31mError: Path must remain inside /home/owner\x1b[0m');
        return;
      }
      setTabs((prev) => prev.map((t) => (t.id === activeTab.id ? { ...t, cwd: next } : t)));
      return;
    }

    if (cmd === 'ls' || cmd.startsWith('ls ')) {
      const dir = cmd === 'ls' ? activeTab.cwd : cmd.slice(3).trim();
      try {
        const res = await nimbusApi.listFiles(dir);
        if (res.files.length === 0) {
          writeLine(activeTab.id, '(empty)');
        } else {
          for (const f of res.files) {
            writeLine(
              activeTab.id,
              `${f.type === 'folder' ? '\x1b[34mdrwxr-xr-x\x1b[0m' : '-rw-r--r--'}  ${String(f.size).padStart(7, ' ')}  ${f.name}`
            );
          }
        }
      } catch (err) {
        writeLine(activeTab.id, `\x1b[31m${err instanceof Error ? err.message : 'ls failed'}\x1b[0m`);
      }
      return;
    }

    if (cmd.startsWith('cat ')) {
      const fileArg = cmd.slice(4).trim();
      const fullPath = fileArg.startsWith('/') ? fileArg : `${activeTab.cwd}/${fileArg}`;
      try {
        const res = await nimbusApi.readFile(fullPath);
        for (const line of (res.file.content_preview || '').split('\n')) {
          writeLine(activeTab.id, line);
        }
      } catch (err) {
        writeLine(activeTab.id, `\x1b[31m${err instanceof Error ? err.message : 'cat failed'}\x1b[0m`);
      }
      return;
    }

    // Remote Execution Engine Dispatch
    setSubmitting(true);
    try {
      const res = await nimbusApi.submitExecution({
        workflow_type: workflowType,
        command: cmd,
        target_path: activeTab.cwd,
      });
      setSelectedJob(res.job);
      for (const line of res.job.logs.split('\n')) {
        writeLine(activeTab.id, line);
      }
      await refreshJobs();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Execution dispatch failed';
      writeLine(activeTab.id, `\x1b[31mError: ${msg}\x1b[0m`);
      addNotification({ title: 'Execution Error', message: msg, severity: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyOutput = async () => {
    const text = (outputBufferRef.current[activeTab.id] || []).join('\n');
    await navigator.clipboard.writeText(text);
    addNotification({ title: 'Copied', message: 'Terminal buffer copied to clipboard.', severity: 'info' });
  };

  const handleCancelJob = async (jobId: string) => {
    await nimbusApi.cancelJob(jobId);
    await refreshJobs();
  };

  return (
    <div className="h-full flex flex-col bg-slate-950 text-slate-100 text-xs">
      {/* Tabs & Engine Header */}
      <div className="px-2 py-1.5 flex items-center justify-between gap-2 bg-slate-900 border-b border-slate-800">
        <div className="flex items-center gap-1 overflow-x-auto">
          {tabs.map((tab) => (
            <div
              key={tab.id}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md cursor-pointer ${
                tab.id === activeTabId ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
              }`}
              onClick={() => setActiveTabId(tab.id)}
            >
              <span className="font-mono text-[11px]">{tab.title}</span>
              {tabs.length > 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    const rest = tabs.filter((t) => t.id !== tab.id);
                    setTabs(rest);
                    if (activeTabId === tab.id) setActiveTabId(rest[0].id);
                  }}
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          ))}
          <button
            type="button"
            title="New Terminal Tab"
            onClick={() => {
              const id = `tab-${Date.now()}`;
              outputBufferRef.current[id] = [];
              setTabs((prev) => [...prev, { id, title: `bash · ${prev.length + 1}`, cwd: '/home/owner/Projects', history: [] }]);
              setActiveTabId(id);
            }}
            className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span className="hidden sm:inline text-[11px] font-mono text-slate-400">
            {githubStatus?.configured ? 'GitHub Actions Live' : 'Preview Validation Runner'}
          </span>
          <button
            type="button"
            onClick={handleCopyOutput}
            title="Copy Terminal Output"
            className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => executeCommand('clear')}
            title="Clear Screen"
            className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main Split: xterm viewport + Job History Sidebar */}
      <div className="flex-1 min-h-0 flex">
        <div className="flex-1 min-w-0 flex flex-col">
          <div ref={termContainerRef} className="flex-1 min-h-0 p-2 bg-[#090d16]" />

          {/* Command Submission Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              executeCommand(commandInput);
            }}
            className="p-2 flex flex-wrap sm:flex-nowrap items-center gap-2 bg-slate-900 border-t border-slate-800"
          >
            <select
              value={workflowType}
              onChange={(e) => setWorkflowType(e.target.value as WorkflowType)}
              className="px-2 py-1.5 rounded bg-slate-800 border border-slate-700 font-mono text-[11px] outline-none"
            >
              <option value="general-execution">general-execution</option>
              <option value="python-execution">python-execution</option>
              <option value="node-execution">node-execution</option>
              <option value="java-execution">java-execution</option>
              <option value="kotlin-execution">kotlin-execution</option>
              <option value="cpp-execution">cpp-execution</option>
              <option value="android-build">android-build</option>
              <option value="android-test">android-test</option>
              <option value="zip-utility">zip-utility</option>
              <option value="project-test">project-test</option>
            </select>

            <input
              type="text"
              value={commandInput}
              onChange={(e) => setCommandInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowUp' && activeTab.history.length > 0) {
                  e.preventDefault();
                  const nextIdx = Math.min(historyIndex + 1, activeTab.history.length - 1);
                  setHistoryIndex(nextIdx);
                  setCommandInput(activeTab.history[nextIdx]);
                } else if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  const nextIdx = historyIndex - 1;
                  if (nextIdx < 0) {
                    setHistoryIndex(-1);
                    setCommandInput('');
                  } else {
                    setHistoryIndex(nextIdx);
                    setCommandInput(activeTab.history[nextIdx]);
                  }
                }
              }}
              placeholder="Enter command (`help`, `ls`, `python main.py`, `npm test`)..."
              className="flex-1 min-w-[180px] px-3 py-1.5 rounded bg-slate-950 border border-slate-800 font-mono text-xs outline-none focus:border-sky-500"
            />

            <button
              type="submit"
              disabled={submitting}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-sky-600 hover:bg-sky-700 text-white font-medium disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5" />
              <span>{submitting ? 'Running' : 'Run Job'}</span>
            </button>
          </form>
        </div>

        {/* Job History Sidebar */}
        <aside className="hidden lg:flex w-64 shrink-0 flex-col border-l border-slate-800 bg-slate-900/50">
          <div className="px-3 py-2 flex items-center justify-between border-b border-slate-800">
            <span className="font-semibold font-display">Execution Jobs</span>
            <button type="button" onClick={refreshJobs} className="p-1 rounded hover:bg-slate-800">
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-slate-800/80">
            {jobs.length === 0 ? (
              <div className="p-4 text-center text-slate-500">No jobs submitted yet.</div>
            ) : (
              jobs.slice(0, 20).map((job) => (
                <div
                  key={job.id}
                  onClick={() => {
                    setSelectedJob(job);
                    outputBufferRef.current[activeTab.id] = job.logs.split('\n');
                    xtermRef.current?.clear();
                    for (const l of job.logs.split('\n')) xtermRef.current?.writeln(l);
                  }}
                  className={`p-2.5 cursor-pointer hover:bg-slate-800/60 space-y-1 ${
                    selectedJob?.id === job.id ? 'bg-slate-800/80' : ''
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] font-medium truncate">{job.workflow_type}</span>
                    <span
                      className={`font-mono text-[10px] ${
                        job.status === 'completed'
                          ? 'text-emerald-400'
                          : job.status === 'failed'
                            ? 'text-rose-400'
                            : job.status === 'cancelled'
                              ? 'text-slate-400'
                              : 'text-amber-400'
                      }`}
                    >
                      {job.status}
                    </span>
                  </div>
                  <div className="font-mono text-[10px] text-slate-400 truncate">{job.command}</div>
                  {['queued', 'dispatched', 'in_progress'].includes(job.status) && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCancelJob(job.id);
                      }}
                      className="inline-flex items-center gap-1 text-[10px] text-rose-400 hover:underline"
                    >
                      <Square className="w-2.5 h-2.5" /> Cancel
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};
