import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Check,
  Command,
  FolderPlus,
  Image as ImageIcon,
  Layers,
  Moon,
  RefreshCw,
  Search,
  Shield,
  SlidersHorizontal,
  Sun,
  Terminal as TerminalIcon,
  Trash2,
} from 'lucide-react';
import type { VirtualFile } from '../../../shared/types.ts';
import { nimbusApi } from '../api.ts';
import { useOS } from '../OSContext.tsx';
import { getWallpaperById, WALLPAPERS } from '../wallpapers.ts';
import { AppIcon } from './AppIcon.tsx';

export const DesktopShell: React.FC<{ children?: React.ReactNode }> = ({ children }) => {
  const {
    workspace,
    accessMode,
    authenticatedEmail,
    settings,
    apps,
    jobs,
    githubStatus,
    windows,
    activeWindowId,
    currentDesktop,
    startMenuOpen,
    launcherOpen,
    notificationsOpen,
    quickSettingsOpen,
    notifications,
    setCurrentDesktop,
    setStartMenuOpen,
    setLauncherOpen,
    setNotificationsOpen,
    setQuickSettingsOpen,
    openApp,
    focusWindow,
    updateSettings,
    addNotification,
    markAllNotificationsRead,
    clearNotifications,
  } = useOS();

  const [now, setNow] = useState(() => new Date());
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFiles, setSearchFiles] = useState<VirtualFile[]>([]);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);
  const [wallpaperFailed, setWallpaperFailed] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    setWallpaperFailed(false);
  }, [settings.wallpaper]);

  useEffect(() => {
    if (!launcherOpen) return;
    let active = true;
    const trimmed = searchQuery.trim();
    nimbusApi
      .listFiles(trimmed ? undefined : '/home/owner', trimmed || undefined)
      .then((res) => {
        if (active) setSearchFiles(res.files.slice(0, 8));
      })
      .catch(() => {
        if (active) setSearchFiles([]);
      });
    return () => {
      active = false;
    };
  }, [launcherOpen, searchQuery]);

  const wallpaper = getWallpaperById(settings.wallpaper);
  const unreadCount = notifications.filter((n) => !n.read).length;
  const activeJobsCount = jobs.filter((j) =>
    ['queued', 'dispatched', 'in_progress'].includes(j.status)
  ).length;

  const enabledApps = useMemo(() => apps.filter((a) => a.enabled), [apps]);
  const desktopApps = useMemo(() => enabledApps.filter((a) => a.pinned_desktop), [enabledApps]);
  const dockApps = useMemo(() => enabledApps.filter((a) => a.pinned_dock), [enabledApps]);
  const currentDesktopWindows = useMemo(
    () => windows.filter((w) => w.desktopIndex === currentDesktop),
    [windows, currentDesktop]
  );

  const filteredApps = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return enabledApps;
    return enabledApps.filter(
      (a) => a.name.toLowerCase().includes(q) || a.category.toLowerCase().includes(q)
    );
  }, [enabledApps, searchQuery]);

  const formattedTime = now.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    hour12: !settings.preferences.clock24h,
  });
  const formattedDate = now.toLocaleDateString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  const handleDesktopContextMenu = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('[data-window-layer], [data-desktop-icon]')) return;
    e.preventDefault();
    setContextMenu({
      x: Math.min(e.clientX, window.innerWidth - 220),
      y: Math.min(e.clientY, window.innerHeight - 220),
    });
  };

  const handleCreateDesktopFolder = async () => {
    setContextMenu(null);
    const folderName = `Folder-${new Date().getMinutes()}${new Date().getSeconds()}`;
    try {
      await nimbusApi.createFile({
        path: `/home/owner/Desktop/${folderName}`,
        type: 'folder',
      });
      addNotification({
        title: 'Folder Created',
        message: `Created /home/owner/Desktop/${folderName}`,
        severity: 'success',
      });
      openApp('file-manager', { dir: '/home/owner/Desktop' });
    } catch (err) {
      addNotification({
        title: 'Failed to create folder',
        message: err instanceof Error ? err.message : 'Unknown error',
        severity: 'error',
      });
    }
  };

  const handleCycleWallpaper = async () => {
    setContextMenu(null);
    const idx = WALLPAPERS.findIndex((w) => w.id === settings.wallpaper);
    const next = WALLPAPERS[(idx + 1) % WALLPAPERS.length];
    await updateSettings({ wallpaper: next.id });
  };

  const desktopCount = settings.preferences.virtualDesktopCount || 3;

  return (
    <div
      onClick={() => setContextMenu(null)}
      onContextMenu={handleDesktopContextMenu}
      className="relative w-full h-full overflow-hidden select-none bg-slate-950 text-slate-900 dark:text-slate-100"
      style={{ backgroundImage: wallpaper.gradientCss }}
    >
      {/* Wallpaper Image */}
      {wallpaper.imageUrl && !wallpaperFailed && (
        <img
          src={wallpaper.imageUrl}
          alt={wallpaper.name}
          referrerPolicy="no-referrer"
          onError={() => setWallpaperFailed(true)}
          className="absolute inset-0 w-full h-full object-cover pointer-events-none"
        />
      )}
      <div className="absolute inset-0 bg-black/15 dark:bg-black/30 pointer-events-none" />

      {/* Top System Bar */}
      <header className="relative z-40 h-10 px-3 flex items-center justify-between gap-4 bg-white/80 dark:bg-slate-950/80 backdrop-blur-xl border-b border-black/10 dark:border-white/10 text-xs">
        {/* Left Zone: Brand & Virtual Desktop Switcher */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => {
              setStartMenuOpen(!startMenuOpen);
              setQuickSettingsOpen(false);
              setNotificationsOpen(false);
            }}
            className="flex items-center gap-2 px-2.5 py-1 rounded-md font-display font-semibold tracking-tight hover:bg-black/5 dark:hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
          >
            <Layers className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
            <span>Nimbus OS</span>
          </button>

          <div className="hidden sm:flex items-center gap-1 p-0.5 rounded-md bg-black/5 dark:bg-white/5">
            {Array.from({ length: desktopCount }).map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setCurrentDesktop(idx)}
                className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  currentDesktop === idx
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Desktop {idx + 1}
              </button>
            ))}
          </div>
        </div>

        {/* Center Zone: Running Windows on Current Desktop */}
        <div className="hidden md:flex items-center gap-1.5 overflow-x-auto max-w-xl">
          {currentDesktopWindows.map((win) => {
            const active = activeWindowId === win.id && !win.minimized;
            return (
              <button
                key={win.id}
                type="button"
                onClick={() => focusWindow(win.id)}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-sky-600 text-white font-medium'
                    : 'bg-black/5 dark:bg-white/5 text-slate-700 dark:text-slate-300 hover:bg-black/10 dark:hover:bg-white/10'
                }`}
              >
                <span className="truncate max-w-[140px]">{win.title}</span>
              </button>
            );
          })}
        </div>

        {/* Right Zone: Search, Status, Quick Settings, Notifications, Clock */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setLauncherOpen(true)}
            title="Search Apps & Files (Alt+Space)"
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-md hover:bg-black/5 dark:hover:bg-white/10 text-slate-700 dark:text-slate-300 transition-colors whitespace-nowrap shrink-0"
          >
            <Search className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Search</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setQuickSettingsOpen(!quickSettingsOpen);
              setNotificationsOpen(false);
              setStartMenuOpen(false);
            }}
            title="Quick Settings & Connection Status"
            className="flex items-center gap-1.5 px-2 py-1 rounded-md hover:bg-black/5 dark:hover:bg-white/10 text-slate-700 dark:text-slate-300 transition-colors whitespace-nowrap shrink-0"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span className="hidden xl:inline font-mono text-[11px]">
              {activeJobsCount > 0 ? `${activeJobsCount} Running` : githubStatus?.configured ? 'GitHub Ready' : 'Preview'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setNotificationsOpen(!notificationsOpen);
              setQuickSettingsOpen(false);
              setStartMenuOpen(false);
            }}
            title="Notifications"
            className="relative flex items-center justify-center w-7 h-7 rounded-md hover:bg-black/5 dark:hover:bg-white/10 text-slate-700 dark:text-slate-300 transition-colors"
          >
            <Bell className="w-3.5 h-3.5" />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-sky-500" />
            )}
          </button>

          <div className="pl-2 border-l border-black/10 dark:border-white/10 flex items-center gap-2 font-mono text-[11px] text-slate-800 dark:text-slate-200 whitespace-nowrap shrink-0">
            <span className="hidden sm:inline">{formattedDate}</span>
            <span className="font-semibold">{formattedTime}</span>
          </div>
        </div>
      </header>

      {/* Desktop Icons Grid */}
      {settings.preferences.showDesktopIcons && (
        <main className="relative z-10 h-[calc(100%-96px)] p-4 sm:p-6 overflow-y-auto">
          <div className="grid grid-cols-3 sm:grid-cols-1 sm:grid-flow-col sm:auto-cols-[96px] sm:grid-rows-[repeat(auto-fill,96px)] gap-3 w-full sm:w-max h-full content-start">
            {desktopApps.map((app) => (
              <button
                key={app.id}
                data-desktop-icon
                type="button"
                onDoubleClick={() => openApp(app.id)}
                onClick={() => {
                  if (window.innerWidth < 768) openApp(app.id);
                }}
                className="group flex flex-col items-center justify-center gap-1.5 p-2 rounded-xl hover:bg-white/15 focus-visible:bg-white/20 focus-visible:outline-none transition-colors text-center"
              >
                <AppIcon appId={app.id} size="lg" />
                <span className="text-[11px] font-medium text-white drop-shadow-sm line-clamp-2 leading-tight">
                  {app.name}
                </span>
              </button>
            ))}
          </div>
        </main>
      )}

      {/* Window Layer */}
      <div data-window-layer className="relative z-20">
        {children}
      </div>

      {/* Bottom Application Dock */}
      <footer className="fixed bottom-2 left-1/2 -translate-x-1/2 z-40 max-w-[96vw]">
        <nav
          aria-label="Application Dock"
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-2xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border border-black/10 dark:border-white/15 shadow-xl overflow-x-auto"
        >
          {dockApps.map((app) => {
            const isOpen = currentDesktopWindows.some((w) => w.appId === app.id);
            return (
              <button
                key={app.id}
                type="button"
                title={app.name}
                onClick={() => openApp(app.id)}
                className="relative group flex flex-col items-center justify-center p-1 rounded-xl hover:-translate-y-1 transition-transform duration-150 shrink-0"
              >
                <AppIcon appId={app.id} size="md" />
                {isOpen && (
                  <span className="mt-0.5 w-1.5 h-1 rounded-full bg-sky-500" />
                )}
              </button>
            );
          })}
        </nav>
      </footer>

      {/* Start Menu Overlay */}
      {startMenuOpen && (
        <div className="fixed top-12 left-3 z-50 w-[min(420px,calc(100vw-24px))] rounded-xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-slate-200 dark:border-slate-800 shadow-2xl p-4">
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="text-sm font-semibold font-display">{workspace?.name || 'Nimbus OS'}</h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {authenticatedEmail} · {accessMode === 'cloudflare-access' ? 'Cloudflare Access' : 'Local Preview'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => openApp('settings')}
              className="px-2.5 py-1 text-xs font-medium rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
            >
              Settings
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2 max-h-[340px] overflow-y-auto pr-1">
            {enabledApps.map((app) => (
              <button
                key={app.id}
                type="button"
                onClick={() => openApp(app.id)}
                className="flex flex-col items-center gap-1.5 p-2.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors text-center"
              >
                <AppIcon appId={app.id} size="md" />
                <span className="text-xs font-medium truncate w-full">{app.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Spotlight-style Search & App Launcher (Alt+Space) */}
      {launcherOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center pt-20 px-4 bg-black/40 backdrop-blur-xs"
          onClick={() => setLauncherOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
          >
            <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-800">
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                autoFocus
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search applications, files in /home/owner, or workflows..."
                className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400"
              />
              <kbd className="px-1.5 py-0.5 text-[10px] font-mono rounded bg-slate-100 dark:bg-slate-800 text-slate-500">
                ESC
              </kbd>
            </div>

            <div className="max-h-96 overflow-y-auto p-2 space-y-3">
              <div>
                <div className="px-2 py-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Applications
                </div>
                <div className="grid grid-cols-2 gap-1">
                  {filteredApps.slice(0, 8).map((app) => (
                    <button
                      key={app.id}
                      type="button"
                      onClick={() => openApp(app.id)}
                      className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-left transition-colors"
                    >
                      <AppIcon appId={app.id} size="sm" />
                      <div className="min-w-0">
                        <div className="text-xs font-medium truncate">{app.name}</div>
                        <div className="text-[11px] text-slate-500 truncate">{app.category}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {searchFiles.length > 0 && (
                <div>
                  <div className="px-2 py-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Workspace Files
                  </div>
                  <div className="space-y-0.5">
                    {searchFiles.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() =>
                          f.type === 'folder'
                            ? openApp('file-manager', { dir: f.path })
                            : openApp('code-studio', { filePath: f.path })
                        }
                        className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-left text-xs transition-colors"
                      >
                        <span className="font-medium truncate">{f.name}</span>
                        <span className="font-mono text-[11px] text-slate-500 truncate ml-3">
                          {f.path}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Quick Settings Flyout */}
      {quickSettingsOpen && (
        <div className="fixed top-12 right-3 z-50 w-80 rounded-xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-slate-200 dark:border-slate-800 shadow-2xl p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold font-display">Quick Settings</h3>
            <span className="text-[11px] text-slate-500 font-mono">
              {accessMode === 'cloudflare-access' ? 'Access Verified' : 'Preview Mode'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() =>
                updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
              }
              className="flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium transition-colors"
            >
              {settings.theme === 'dark' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
              <span>{settings.theme === 'dark' ? 'Dark Mode' : 'Light Mode'}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                updateSettings({
                  preferences: { showDesktopIcons: !settings.preferences.showDesktopIcons },
                })
              }
              className="flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium transition-colors"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{settings.preferences.showDesktopIcons ? 'Icons On' : 'Icons Off'}</span>
            </button>
          </div>

          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Execution Engine</span>
              <span className="font-mono">
                {githubStatus?.configured ? 'GitHub Actions' : 'Local Preview'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Active Jobs</span>
              <span className="font-mono">{activeJobsCount}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Owner Policy</span>
              <span className="font-mono truncate max-w-[150px]">{authenticatedEmail}</span>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => openApp('system-monitor')}
              className="flex-1 py-1.5 text-xs font-medium rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
            >
              System Monitor
            </button>
            <button
              type="button"
              onClick={() => openApp('settings')}
              className="flex-1 py-1.5 text-xs font-medium rounded-md bg-sky-600 text-white hover:bg-sky-700 transition-colors"
            >
              All Settings
            </button>
          </div>
        </div>
      )}

      {/* Notification Center Drawer */}
      {notificationsOpen && (
        <div className="fixed top-12 right-3 z-50 w-80 max-h-[75vh] flex flex-col rounded-xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
          <div className="px-4 py-3 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
            <h3 className="text-xs font-semibold font-display">Notifications</h3>
            <div className="flex items-center gap-2 text-[11px]">
              <button
                type="button"
                onClick={markAllNotificationsRead}
                className="text-sky-600 dark:text-sky-400 hover:underline"
              >
                Mark read
              </button>
              <button
                type="button"
                onClick={clearNotifications}
                className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800">
            {notifications.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">No notifications</div>
            ) : (
              notifications.map((n) => (
                <div key={n.id} className="p-3 space-y-1">
                  <div className="flex items-center justify-between text-xs font-medium">
                    <span>{n.title}</span>
                    <span className="font-mono text-[10px] text-slate-400">
                      {new Date(n.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                    {n.message}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Desktop Right-Click Context Menu */}
      {contextMenu && (
        <div
          style={{ left: contextMenu.x, top: contextMenu.y }}
          className="fixed z-50 w-52 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl py-1 text-xs"
        >
          <button
            type="button"
            onClick={handleCreateDesktopFolder}
            className="w-full px-3 py-2 flex items-center gap-2 hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
          >
            <FolderPlus className="w-3.5 h-3.5" />
            <span>New Folder on Desktop</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setContextMenu(null);
              openApp('terminal');
            }}
            className="w-full px-3 py-2 flex items-center gap-2 hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
          >
            <TerminalIcon className="w-3.5 h-3.5" />
            <span>Open Terminal</span>
          </button>
          <button
            type="button"
            onClick={handleCycleWallpaper}
            className="w-full px-3 py-2 flex items-center gap-2 hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>Next Wallpaper</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setContextMenu(null);
              openApp('settings');
            }}
            className="w-full px-3 py-2 flex items-center gap-2 hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
          >
            <Shield className="w-3.5 h-3.5" />
            <span>Workspace & Security</span>
          </button>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="w-full px-3 py-2 flex items-center gap-2 hover:bg-slate-100 dark:hover:bg-slate-800 text-left border-t border-slate-200 dark:border-slate-800 mt-1"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Reload Desktop</span>
          </button>
        </div>
      )}
    </div>
  );
};
