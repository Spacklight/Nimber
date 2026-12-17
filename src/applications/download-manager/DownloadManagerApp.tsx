import React from 'react';
import { Download, FolderOpen } from 'lucide-react';
import { useOS } from '../../os/OSContext.tsx';

export const DownloadManagerApp: React.FC = () => {
  const { downloads, openApp } = useOS();

  return (
    <div className="h-full flex flex-col bg-white dark:bg-slate-950 text-xs">
      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold font-display">Download Manager</h2>
          <p className="text-[11px] text-slate-500">Workspace exports, project ZIPs, and GitHub Actions build artifacts</p>
        </div>
        <button
          type="button"
          onClick={() => openApp('file-manager', { dir: '/home/owner/Downloads' })}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <FolderOpen className="w-3.5 h-3.5" /> Open /Downloads
        </button>
      </div>

      <div className="flex-1 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800">
        {downloads.length === 0 ? (
          <div className="p-10 text-center text-slate-500 space-y-2">
            <Download className="w-8 h-8 mx-auto opacity-40" />
            <div>No downloads yet in this session.</div>
            <div className="text-[11px]">
              Download any file from File Manager, export a project ZIP in Code Studio / Android Studio, or fetch GitHub Actions artifacts.
            </div>
          </div>
        ) : (
          downloads.map((d) => (
            <div key={d.id} className="px-4 py-3 flex items-center justify-between gap-4">
              <div>
                <div className="font-medium">{d.name}</div>
                <div className="font-mono text-[11px] text-slate-500">
                  {d.source} · {Math.max(1, Math.round(d.size / 1024))} KB · {d.status}
                </div>
              </div>
              <span className="font-mono text-[11px] text-slate-400">
                {new Date(d.createdAt).toLocaleTimeString()}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
