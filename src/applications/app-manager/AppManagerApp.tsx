import React from 'react';
import { Package, Shield } from 'lucide-react';
import { AppIcon } from '../../os/components/AppIcon.tsx';
import { useOS } from '../../os/OSContext.tsx';

export const AppManagerApp: React.FC = () => {
  const { apps, updateAppState, openApp, addNotification } = useOS();

  return (
    <div className="h-full flex flex-col bg-white dark:bg-slate-950 text-xs">
      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold font-display">Personal Application Manager</h2>
          <p className="text-[11px] text-slate-500">
            Manage built-in and trusted modules, permissions, and Desktop/Dock shortcuts.
          </p>
        </div>
        <span className="font-mono text-[11px] text-slate-500">{apps.length} installed</span>
      </div>

      <div className="flex-1 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800">
        {apps.map((app) => (
          <div key={app.id} className="p-3.5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-[220px]">
              <AppIcon appId={app.id} size="md" />
              <div>
                <div className="font-semibold flex items-center gap-2">
                  <span>{app.name}</span>
                  <span className="font-mono text-[10px] text-slate-500">v{app.version}</span>
                </div>
                <div className="text-[11px] text-slate-500">
                  {app.category} · Permissions: {app.permissions.length > 0 ? app.permissions.join(', ') : 'none'}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={app.pinned_desktop}
                  onChange={(e) => updateAppState(app.id, { pinned_desktop: e.target.checked })}
                />
                <span>Desktop</span>
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={app.pinned_dock}
                  onChange={(e) => updateAppState(app.id, { pinned_dock: e.target.checked })}
                />
                <span>Dock</span>
              </label>
              <button
                type="button"
                disabled={app.id === 'app-manager' || app.id === 'settings'}
                onClick={() => updateAppState(app.id, { enabled: !app.enabled })}
                className={`px-2.5 py-1 rounded font-medium disabled:opacity-40 ${
                  app.enabled
                    ? 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-400'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                }`}
              >
                {app.enabled ? 'Enabled' : 'Disabled'}
              </button>
              <button
                type="button"
                onClick={() => {
                  addNotification({
                    title: `${app.name} up to date`,
                    message: `Running trusted module v${app.version}.`,
                    severity: 'info',
                  });
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Package className="w-3 h-3" /> Check Update
              </button>
              <button
                type="button"
                disabled={!app.enabled}
                onClick={() => openApp(app.id)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-sky-600 text-white disabled:opacity-40"
              >
                <Shield className="w-3 h-3" /> Open
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
