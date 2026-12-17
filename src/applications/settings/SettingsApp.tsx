import React, { useState } from 'react';
import { Download, HardDrive, Keyboard, Monitor, Moon, ShieldCheck, Sun } from 'lucide-react';
import { useOS } from '../../os/OSContext.tsx';
import { WALLPAPERS } from '../../os/wallpapers.ts';

type SettingsSection = 'appearance' | 'desktop' | 'shortcuts' | 'storage' | 'system';

export const SettingsApp: React.FC = () => {
  const { workspace, accessMode, authenticatedEmail, settings, githubStatus, apps, updateSettings, openApp } = useOS();
  const [section, setSection] = useState<SettingsSection>('appearance');

  return (
    <div className="h-full flex bg-white dark:bg-slate-950 text-xs">
      {/* Sidebar */}
      <aside className="w-48 shrink-0 border-r border-slate-200 dark:border-slate-800 p-2 space-y-0.5 bg-slate-50/70 dark:bg-slate-900/30">
        {(
          [
            ['appearance', 'Appearance & Theme', Monitor],
            ['desktop', 'Desktop & Clock', Sun],
            ['shortcuts', 'Keyboard Shortcuts', Keyboard],
            ['storage', 'Storage & Apps', HardDrive],
            ['system', 'System & Access', ShieldCheck],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSection(id)}
            className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-md text-left transition-colors ${
              section === id
                ? 'bg-sky-600 text-white font-medium'
                : 'hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
          >
            <Icon className="w-3.5 h-3.5 shrink-0" />
            <span>{label}</span>
          </button>
        ))}
      </aside>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {section === 'appearance' && (
          <>
            <div className="space-y-2">
              <h2 className="text-base font-semibold font-display">Theme Mode</h2>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => updateSettings({ theme: 'light' })}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg border ${
                    settings.theme === 'light'
                      ? 'border-sky-600 bg-sky-50 dark:bg-sky-950/30 text-sky-700 dark:text-sky-300 font-medium'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <Sun className="w-4 h-4" /> Light Theme
                </button>
                <button
                  type="button"
                  onClick={() => updateSettings({ theme: 'dark' })}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg border ${
                    settings.theme === 'dark'
                      ? 'border-sky-600 bg-sky-50 dark:bg-sky-950/30 text-sky-700 dark:text-sky-300 font-medium'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <Moon className="w-4 h-4" /> Dark Theme
                </button>
              </div>
            </div>

            <div className="space-y-3">
              <h2 className="text-base font-semibold font-display">Desktop Wallpaper</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {WALLPAPERS.map((wp) => {
                  const active = settings.wallpaper === wp.id;
                  return (
                    <button
                      key={wp.id}
                      type="button"
                      onClick={() => updateSettings({ wallpaper: wp.id })}
                      className={`text-left rounded-xl overflow-hidden border transition-all ${
                        active
                          ? 'border-sky-500 ring-2 ring-sky-500/30'
                          : 'border-slate-200 dark:border-slate-800 hover:border-slate-400'
                      }`}
                    >
                      <div className="h-24 w-full relative" style={{ backgroundImage: wp.gradientCss }}>
                        {wp.imageUrl && (
                          <img
                            src={wp.imageUrl}
                            alt={wp.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        )}
                      </div>
                      <div className="p-2.5">
                        <div className="font-semibold">{wp.name}</div>
                        <div className="text-[11px] text-slate-500">{wp.subtitle}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {section === 'desktop' && (
          <div className="space-y-4 max-w-md">
            <h2 className="text-base font-semibold font-display">Workspace Preferences</h2>
            <label className="flex items-center justify-between py-2 border-b border-slate-200 dark:border-slate-800">
              <span>Show Desktop Icons</span>
              <input
                type="checkbox"
                checked={settings.preferences.showDesktopIcons}
                onChange={(e) => updateSettings({ preferences: { showDesktopIcons: e.target.checked } })}
              />
            </label>
            <label className="flex items-center justify-between py-2 border-b border-slate-200 dark:border-slate-800">
              <span>24-Hour System Clock</span>
              <input
                type="checkbox"
                checked={settings.preferences.clock24h}
                onChange={(e) => updateSettings({ preferences: { clock24h: e.target.checked } })}
              />
            </label>
            <label className="flex items-center justify-between py-2 border-b border-slate-200 dark:border-slate-800">
              <span>Desktop Notifications</span>
              <input
                type="checkbox"
                checked={settings.preferences.notificationsEnabled}
                onChange={(e) => updateSettings({ preferences: { notificationsEnabled: e.target.checked } })}
              />
            </label>
            <label className="flex items-center justify-between py-2 border-b border-slate-200 dark:border-slate-800">
              <span>Virtual Desktops</span>
              <select
                value={settings.preferences.virtualDesktopCount}
                onChange={(e) => updateSettings({ preferences: { virtualDesktopCount: Number(e.target.value) } })}
                className="px-2 py-1 rounded border border-slate-200 dark:border-slate-800 bg-transparent"
              >
                <option value={2}>2 Desktops</option>
                <option value={3}>3 Desktops</option>
                <option value={4}>4 Desktops</option>
              </select>
            </label>
            <label className="flex items-center justify-between py-2 border-b border-slate-200 dark:border-slate-800">
              <span>Language</span>
              <select
                value={settings.preferences.language}
                onChange={(e) => updateSettings({ preferences: { language: e.target.value } })}
                className="px-2 py-1 rounded border border-slate-200 dark:border-slate-800 bg-transparent"
              >
                <option value="en-US">English (US)</option>
                <option value="en-GB">English (UK)</option>
              </select>
            </label>
          </div>
        )}

        {section === 'shortcuts' && (
          <div className="space-y-3 max-w-lg">
            <h2 className="text-base font-semibold font-display">Keyboard Shortcuts</h2>
            <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
              {Object.entries(settings.preferences.shortcuts).map(([action, combo]) => (
                <div key={action} className="px-3 py-2 flex items-center justify-between">
                  <span className="capitalize">{action.replace(/([A-Z])/g, ' $1')}</span>
                  <kbd className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[11px]">{combo}</kbd>
                </div>
              ))}
            </div>
          </div>
        )}

        {section === 'storage' && (
          <div className="space-y-4 max-w-lg">
            <h2 className="text-base font-semibold font-display">Storage & Application Management</h2>
            <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-500">Metadata Database</span>
                <span className="font-mono">Cloudflare D1 (nimbus-os-db)</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Project Source Backing</span>
                <span className="font-mono">Private GitHub Repository</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Safe Browser Upload Cap</span>
                <span className="font-mono">5 MB per inline request</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Installed Applications</span>
                <span className="font-mono">{apps.length} modules</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => openApp('app-manager')}
              className="px-3 py-2 rounded-md bg-sky-600 text-white font-medium hover:bg-sky-700"
            >
              Open Personal App Manager
            </button>
          </div>
        )}

        {section === 'system' && (
          <div className="space-y-4 max-w-lg">
            <h2 className="text-base font-semibold font-display">System & Security Status</h2>
            <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-500">Workspace Name</span>
                <span className="font-medium">{workspace?.name || 'Nimbus Personal Workspace'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Authorized Single Owner</span>
                <span className="font-mono">{authenticatedEmail}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Access Gate Mode</span>
                <span className="font-mono">{accessMode}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">GitHub Execution Engine</span>
                <span className="font-mono">
                  {githubStatus?.configured ? `Connected (${githubStatus.owner}/${githubStatus.executionRepo})` : 'Preview Mode (Unconfigured)'}
                </span>
              </div>
            </div>

            <a
              href="/api/v1/system/export-zip"
              download="Nimbus-OS-Cloudflare-Production.zip"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-medium"
            >
              <Download className="w-4 h-4" />
              <span>Download Nimbus-OS-Cloudflare-Production.zip</span>
            </a>
          </div>
        )}
      </div>
    </div>
  );
};
