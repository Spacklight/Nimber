import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type {
  DownloadItem,
  ExecutionJob,
  GitHubConnectionStatus,
  InstalledAppRecord,
  OSNotification,
  Workspace,
  WorkspacePreferences,
  WorkspaceSettings,
} from '../../shared/types.ts';
import { nimbusApi } from './api.ts';
import { DEFAULT_PREFERENCES } from '../../worker/d1-store.ts';

export type SnapMode = 'none' | 'left' | 'right' | 'maximized';

export interface WindowInstance {
  id: string;
  appId: string;
  title: string;
  desktopIndex: number;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  minimized: boolean;
  snap: SnapMode;
  launchPayload?: Record<string, unknown>;
}

interface SavedGeometry {
  x: number;
  y: number;
  width: number;
  height: number;
}

const GEOMETRY_STORAGE_KEY = 'nimbus-os-window-geometry-v1';

function loadSavedGeometries(): Record<string, SavedGeometry> {
  try {
    const raw = localStorage.getItem(GEOMETRY_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, SavedGeometry>) : {};
  } catch {
    return {};
  }
}

function saveGeometry(appId: string, geom: SavedGeometry) {
  try {
    const current = loadSavedGeometries();
    current[appId] = geom;
    localStorage.setItem(GEOMETRY_STORAGE_KEY, JSON.stringify(current));
  } catch {
    // ignore storage errors
  }
}

export const APP_DEFAULT_DIMENSIONS: Record<string, { width: number; height: number; title: string }> = {
  'file-manager': { width: 920, height: 600, title: 'File Manager' },
  terminal: { width: 820, height: 520, title: 'Terminal' },
  'code-studio': { width: 1040, height: 660, title: 'Code Studio' },
  'android-studio': { width: 1040, height: 660, title: 'Android Studio' },
  'git-manager': { width: 960, height: 620, title: 'Git Manager' },
  browser: { width: 920, height: 600, title: 'Web Browser' },
  'text-editor': { width: 760, height: 540, title: 'Text Editor' },
  'pdf-viewer': { width: 800, height: 580, title: 'PDF Viewer' },
  'image-viewer': { width: 760, height: 540, title: 'Image Viewer' },
  'archive-manager': { width: 760, height: 520, title: 'Archive Manager' },
  'download-manager': { width: 740, height: 480, title: 'Download Manager' },
  calculator: { width: 340, height: 480, title: 'Calculator' },
  notes: { width: 760, height: 520, title: 'Notes' },
  'system-monitor': { width: 840, height: 560, title: 'System Monitor' },
  'task-manager': { width: 780, height: 520, title: 'Task Manager' },
  'app-manager': { width: 840, height: 560, title: 'App Manager' },
  settings: { width: 880, height: 580, title: 'Settings' },
};

interface OSContextValue {
  booting: boolean;
  workspace: Workspace | null;
  accessMode: 'cloudflare-access' | 'local-dev';
  authenticatedEmail: string;
  settings: WorkspaceSettings;
  apps: InstalledAppRecord[];
  jobs: ExecutionJob[];
  githubStatus: GitHubConnectionStatus | null;
  windows: WindowInstance[];
  activeWindowId: string | null;
  currentDesktop: number;
  startMenuOpen: boolean;
  launcherOpen: boolean;
  notificationsOpen: boolean;
  quickSettingsOpen: boolean;
  notifications: OSNotification[];
  downloads: DownloadItem[];

  setCurrentDesktop: (index: number) => void;
  setStartMenuOpen: (open: boolean) => void;
  setLauncherOpen: (open: boolean) => void;
  setNotificationsOpen: (open: boolean) => void;
  setQuickSettingsOpen: (open: boolean) => void;

  openApp: (appId: string, payload?: Record<string, unknown>) => void;
  closeWindow: (winId: string) => void;
  focusWindow: (winId: string) => void;
  minimizeWindow: (winId: string) => void;
  toggleMaximizeWindow: (winId: string) => void;
  snapWindow: (winId: string, mode: SnapMode) => void;
  moveWindow: (winId: string, x: number, y: number) => void;
  resizeWindow: (winId: string, width: number, height: number, x?: number, y?: number) => void;

  updateSettings: (
    patch: Partial<Pick<WorkspaceSettings, 'theme' | 'wallpaper'>> & {
      preferences?: Partial<WorkspacePreferences>;
    }
  ) => Promise<void>;
  updateAppState: (
    id: string,
    patch: Partial<Pick<InstalledAppRecord, 'enabled' | 'pinned_desktop' | 'pinned_dock' | 'version'>>
  ) => Promise<void>;
  refreshJobs: () => Promise<void>;
  refreshGitHubStatus: () => Promise<void>;
  addNotification: (n: Omit<OSNotification, 'id' | 'timestamp' | 'read'>) => void;
  markAllNotificationsRead: () => void;
  clearNotifications: () => void;
  recordDownload: (item: Omit<DownloadItem, 'id' | 'createdAt'>) => void;
}

const OSContext = createContext<OSContextValue | null>(null);

export const OSProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [booting, setBooting] = useState(true);
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [accessMode, setAccessMode] = useState<'cloudflare-access' | 'local-dev'>('local-dev');
  const [authenticatedEmail, setAuthenticatedEmail] = useState('owner@example.com');
  const [settings, setSettings] = useState<WorkspaceSettings>({
    id: 'primary-settings',
    workspace_id: 'primary',
    theme: 'dark',
    wallpaper: 'alpine-dusk',
    preferences: DEFAULT_PREFERENCES,
    updated_at: new Date().toISOString(),
  });
  const [apps, setApps] = useState<InstalledAppRecord[]>([]);
  const [jobs, setJobs] = useState<ExecutionJob[]>([]);
  const [githubStatus, setGitHubStatus] = useState<GitHubConnectionStatus | null>(null);

  const [windows, setWindows] = useState<WindowInstance[]>([]);
  const [activeWindowId, setActiveWindowId] = useState<string | null>(null);
  const [currentDesktop, setCurrentDesktop] = useState(0);
  const [startMenuOpen, setStartMenuOpen] = useState(false);
  const [launcherOpen, setLauncherOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [quickSettingsOpen, setQuickSettingsOpen] = useState(false);

  const [notifications, setNotifications] = useState<OSNotification[]>([
    {
      id: 'welcome-notif',
      title: 'Nimbus OS Ready',
      message: 'Single-owner Cloudflare workspace initialized. Press Alt+Space to search apps and files.',
      severity: 'info',
      timestamp: new Date().toISOString(),
      read: false,
    },
  ]);

  const [downloads, setDownloads] = useState<DownloadItem[]>([]);
  const zCounterRef = useRef(20);

  // Sync Tailwind .dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

  const refreshJobs = useCallback(async () => {
    try {
      const res = await nimbusApi.listJobs();
      setJobs(res.jobs);
    } catch {
      // ignore transient poll failures
    }
  }, []);

  const refreshGitHubStatus = useCallback(async () => {
    try {
      const res = await nimbusApi.getGitHubStatus();
      setGitHubStatus(res.status);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [wsRes, settingsRes, appsRes, jobsRes, ghRes] = await Promise.all([
          nimbusApi.getWorkspace(),
          nimbusApi.getSettings(),
          nimbusApi.listApps(),
          nimbusApi.listJobs(),
          nimbusApi.getGitHubStatus(),
        ]);
        if (!active) return;
        setWorkspace(wsRes.workspace);
        setAccessMode(wsRes.accessMode);
        setAuthenticatedEmail(wsRes.authenticatedEmail);
        setSettings(settingsRes.settings);
        setApps(appsRes.apps);
        setJobs(jobsRes.jobs);
        setGitHubStatus(ghRes.status);
      } finally {
        if (active) setBooting(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const addNotification = useCallback((n: Omit<OSNotification, 'id' | 'timestamp' | 'read'>) => {
    setNotifications((prev) => [
      {
        ...n,
        id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toISOString(),
        read: false,
      },
      ...prev.slice(0, 49),
    ]);
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const clearNotifications = useCallback(() => {
    setNotifications([]);
  }, []);

  const recordDownload = useCallback((item: Omit<DownloadItem, 'id' | 'createdAt'>) => {
    setDownloads((prev) => [
      {
        ...item,
        id: `dl-${Date.now()}`,
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);
  }, []);

  const focusWindow = useCallback((winId: string) => {
    zCounterRef.current += 1;
    const nextZ = zCounterRef.current;
    setWindows((prev) =>
      prev.map((w) => (w.id === winId ? { ...w, zIndex: nextZ, minimized: false } : w))
    );
    setActiveWindowId(winId);
  }, []);

  const openApp = useCallback(
    (appId: string, payload?: Record<string, unknown>) => {
      const appRecord = apps.find((a) => a.id === appId);
      if (appRecord && !appRecord.enabled) {
        addNotification({
          title: `${appRecord.name} is disabled`,
          message: 'Enable this application inside App Manager or Settings before launching.',
          severity: 'warning',
        });
        return;
      }

      setStartMenuOpen(false);
      setLauncherOpen(false);
      setNotificationsOpen(false);
      setQuickSettingsOpen(false);

      const existing = windows.find((w) => w.appId === appId && w.desktopIndex === currentDesktop);
      if (existing) {
        zCounterRef.current += 1;
        const nextZ = zCounterRef.current;
        setWindows((prev) =>
          prev.map((w) =>
            w.id === existing.id
              ? {
                  ...w,
                  minimized: false,
                  zIndex: nextZ,
                  launchPayload: payload ?? w.launchPayload,
                }
              : w
          )
        );
        setActiveWindowId(existing.id);
        return;
      }

      const defaults = APP_DEFAULT_DIMENSIONS[appId] ?? { width: 800, height: 540, title: appId };
      const saved = loadSavedGeometries()[appId];
      const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
      const vh = typeof window !== 'undefined' ? window.innerHeight : 800;

      const offset = (windows.length % 5) * 26;
      const width = Math.min(saved?.width ?? defaults.width, Math.max(320, vw - 40));
      const height = Math.min(saved?.height ?? defaults.height, Math.max(280, vh - 96));
      const x = Math.max(16, Math.min(saved?.x ?? 90 + offset, vw - width - 16));
      const y = Math.max(48, Math.min(saved?.y ?? 64 + offset, vh - height - 64));

      zCounterRef.current += 1;
      const winId = `win-${appId}-${Date.now()}`;
      const newWin: WindowInstance = {
        id: winId,
        appId,
        title: defaults.title,
        desktopIndex: currentDesktop,
        x,
        y,
        width,
        height,
        zIndex: zCounterRef.current,
        minimized: false,
        snap: vw < 768 ? 'maximized' : 'none',
        launchPayload: payload,
      };

      setWindows((prev) => [...prev, newWin]);
      setActiveWindowId(winId);
    },
    [apps, currentDesktop, windows, addNotification]
  );

  const closeWindow = useCallback((winId: string) => {
    setWindows((prev) => prev.filter((w) => w.id !== winId));
    setActiveWindowId((curr) => (curr === winId ? null : curr));
  }, []);

  const minimizeWindow = useCallback((winId: string) => {
    setWindows((prev) => prev.map((w) => (w.id === winId ? { ...w, minimized: true } : w)));
    setActiveWindowId((curr) => (curr === winId ? null : curr));
  }, []);

  const toggleMaximizeWindow = useCallback((winId: string) => {
    setWindows((prev) =>
      prev.map((w) =>
        w.id === winId ? { ...w, snap: w.snap === 'maximized' ? 'none' : 'maximized' } : w
      )
    );
  }, []);

  const snapWindow = useCallback((winId: string, snap: SnapMode) => {
    setWindows((prev) => prev.map((w) => (w.id === winId ? { ...w, snap } : w)));
  }, []);

  const moveWindow = useCallback((winId: string, x: number, y: number) => {
    setWindows((prev) =>
      prev.map((w) => {
        if (w.id !== winId) return w;
        saveGeometry(w.appId, { x, y, width: w.width, height: w.height });
        return { ...w, x, y, snap: 'none' };
      })
    );
  }, []);

  const resizeWindow = useCallback(
    (winId: string, width: number, height: number, x?: number, y?: number) => {
      setWindows((prev) =>
        prev.map((w) => {
          if (w.id !== winId) return w;
          const nextX = x ?? w.x;
          const nextY = y ?? w.y;
          saveGeometry(w.appId, { x: nextX, y: nextY, width, height });
          return { ...w, width, height, x: nextX, y: nextY, snap: 'none' };
        })
      );
    },
    []
  );

  const updateSettings = useCallback(
    async (
      patch: Partial<Pick<WorkspaceSettings, 'theme' | 'wallpaper'>> & {
        preferences?: Partial<WorkspacePreferences>;
      }
    ) => {
      const res = await nimbusApi.updateSettings(patch);
      setSettings(res.settings);
    },
    []
  );

  const updateAppState = useCallback(
    async (
      id: string,
      patch: Partial<Pick<InstalledAppRecord, 'enabled' | 'pinned_desktop' | 'pinned_dock' | 'version'>>
    ) => {
      const res = await nimbusApi.updateApp(id, patch);
      setApps((prev) => prev.map((a) => (a.id === id ? res.app : a)));
    },
    []
  );

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && e.code === 'Space') {
        e.preventDefault();
        setLauncherOpen((v) => !v);
      } else if (e.ctrlKey && e.altKey && e.key.toLowerCase() === 't') {
        e.preventDefault();
        openApp('terminal');
      } else if (e.ctrlKey && e.altKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        openApp('file-manager');
      } else if (e.ctrlKey && e.altKey && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        openApp('code-studio');
      } else if (e.ctrlKey && e.altKey && e.key === 'ArrowRight') {
        e.preventDefault();
        setCurrentDesktop((d) => (d + 1) % (settings.preferences.virtualDesktopCount || 3));
      } else if (e.ctrlKey && e.altKey && e.key === 'ArrowLeft') {
        e.preventDefault();
        const count = settings.preferences.virtualDesktopCount || 3;
        setCurrentDesktop((d) => (d - 1 + count) % count);
      } else if (e.key === 'Escape') {
        setStartMenuOpen(false);
        setLauncherOpen(false);
        setNotificationsOpen(false);
        setQuickSettingsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [openApp, settings.preferences.virtualDesktopCount]);

  return (
    <OSContext.Provider
      value={{
        booting,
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
        downloads,
        setCurrentDesktop,
        setStartMenuOpen,
        setLauncherOpen,
        setNotificationsOpen,
        setQuickSettingsOpen,
        openApp,
        closeWindow,
        focusWindow,
        minimizeWindow,
        toggleMaximizeWindow,
        snapWindow,
        moveWindow,
        resizeWindow,
        updateSettings,
        updateAppState,
        refreshJobs,
        refreshGitHubStatus,
        addNotification,
        markAllNotificationsRead,
        clearNotifications,
        recordDownload,
      }}
    >
      {children}
    </OSContext.Provider>
  );
};

export function useOS(): OSContextValue {
  const ctx = useContext(OSContext);
  if (!ctx) throw new Error('useOS must be used inside OSProvider');
  return ctx;
}
