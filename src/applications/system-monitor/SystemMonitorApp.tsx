import React, { useEffect, useState } from 'react';
import { Activity, RefreshCw } from 'lucide-react';
import type { AuditLog } from '../../../shared/types.ts';
import { nimbusApi } from '../../os/api.ts';
import { useOS } from '../../os/OSContext.tsx';

export const SystemMonitorApp: React.FC = () => {
  const { jobs, refreshJobs, windows, apps, githubStatus } = useOS();
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [fileStats, setFileStats] = useState({ count: 0, totalBytes: 0 });

  const loadMetrics = async () => {
    await refreshJobs();
    const [logsRes, filesRes] = await Promise.all([nimbusApi.listAuditLogs(), nimbusApi.listFiles()]);
    setAuditLogs(logsRes.logs);
    const totalBytes = filesRes.files.reduce((acc, f) => acc + (f.size || 0), 0);
    setFileStats({ count: filesRes.files.length, totalBytes });
  };

  useEffect(() => {
    loadMetrics();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const completedJobs = jobs.filter((j) => j.status === 'completed').length;
  const failedJobs = jobs.filter((j) => j.status === 'failed').length;
  const activeJobs = jobs.filter((j) => ['queued', 'dispatched', 'in_progress'].includes(j.status)).length;

  return (
    <div className="h-full flex flex-col bg-white dark:bg-slate-950 text-xs overflow-y-auto p-4 space-y-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-emerald-500" />
          <h2 className="text-sm font-semibold font-display">System Monitor & Audit Log</h2>
        </div>
        <button
          type="button"
          onClick={loadMetrics}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      {/* Real Workspace Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800">
          <div className="text-[11px] text-slate-500">Active Windows</div>
          <div className="text-lg font-mono font-semibold mt-0.5">{windows.length}</div>
        </div>
        <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800">
          <div className="text-[11px] text-slate-500">VFS Objects</div>
          <div className="text-lg font-mono font-semibold mt-0.5">
            {fileStats.count} <span className="text-[11px] text-slate-500">({Math.round(fileStats.totalBytes / 1024)} KB)</span>
          </div>
        </div>
        <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800">
          <div className="text-[11px] text-slate-500">Execution Jobs</div>
          <div className="text-lg font-mono font-semibold mt-0.5">
            {jobs.length} <span className="text-[11px] text-slate-500">({activeJobs} active · {completedJobs} ok · {failedJobs} err)</span>
          </div>
        </div>
        <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800">
          <div className="text-[11px] text-slate-500">Runner Status</div>
          <div className="text-sm font-mono font-semibold mt-1">
            {githubStatus?.configured ? 'GitHub Actions' : 'Local Preview'} · {apps.filter((a) => a.enabled).length} apps
          </div>
        </div>
      </div>

      {/* Audit Logs */}
      <div className="space-y-2">
        <h3 className="font-semibold font-display">Security & Workspace Audit Trail (D1)</h3>
        <div className="border border-slate-200 dark:border-slate-800 rounded-lg divide-y divide-slate-200 dark:divide-slate-800">
          {auditLogs.length === 0 ? (
            <div className="p-4 text-slate-500">No audit entries recorded yet.</div>
          ) : (
            auditLogs.map((log) => (
              <div key={log.id} className="px-3 py-2 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <span className="font-mono font-semibold text-sky-600 dark:text-sky-400 mr-2">{log.action}</span>
                  <span className="text-slate-700 dark:text-slate-300">{log.details}</span>
                </div>
                <span className="font-mono text-[10px] text-slate-500 shrink-0">
                  {new Date(log.created_at).toLocaleTimeString()}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
