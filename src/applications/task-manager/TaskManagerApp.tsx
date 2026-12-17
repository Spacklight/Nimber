import React from 'react';
import { Square, X } from 'lucide-react';
import { nimbusApi } from '../../os/api.ts';
import { useOS } from '../../os/OSContext.tsx';

export const TaskManagerApp: React.FC = () => {
  const { windows, jobs, focusWindow, closeWindow, refreshJobs } = useOS();

  return (
    <div className="h-full flex flex-col bg-white dark:bg-slate-950 text-xs overflow-y-auto p-4 space-y-6">
      <div className="space-y-2">
        <h2 className="text-sm font-semibold font-display">Open Desktop Windows ({windows.length})</h2>
        <div className="border border-slate-200 dark:border-slate-800 rounded-lg divide-y divide-slate-200 dark:divide-slate-800">
          {windows.map((w) => (
            <div key={w.id} className="px-3 py-2 flex items-center justify-between">
              <div>
                <div className="font-medium">{w.title}</div>
                <div className="font-mono text-[11px] text-slate-500">
                  Desktop {w.desktopIndex + 1} · {w.width}x{w.height} · {w.minimized ? 'Minimized' : w.snap}
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => focusWindow(w.id)}
                  className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Focus
                </button>
                <button
                  type="button"
                  onClick={() => closeWindow(w.id)}
                  className="p-1.5 rounded text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  title="Close Window"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <h2 className="text-sm font-semibold font-display">Remote Execution Queue ({jobs.length})</h2>
        <div className="border border-slate-200 dark:border-slate-800 rounded-lg divide-y divide-slate-200 dark:divide-slate-800">
          {jobs.length === 0 ? (
            <div className="p-4 text-slate-500">No execution jobs recorded.</div>
          ) : (
            jobs.map((job) => (
              <div key={job.id} className="px-3 py-2 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-mono font-medium">{job.workflow_type} · {job.status}</div>
                  <div className="font-mono text-[11px] text-slate-500 truncate">{job.command}</div>
                </div>
                {['queued', 'dispatched', 'in_progress'].includes(job.status) && (
                  <button
                    type="button"
                    onClick={async () => {
                      await nimbusApi.cancelJob(job.id);
                      await refreshJobs();
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-rose-600 text-white"
                  >
                    <Square className="w-3 h-3" /> Cancel
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
