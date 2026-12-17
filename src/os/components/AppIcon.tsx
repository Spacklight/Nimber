import React from 'react';
import {
  Activity,
  Archive,
  Calculator,
  Code2,
  Download,
  FileText,
  FolderOpen,
  GitBranch,
  Globe,
  HardDrive,
  Image as ImageIcon,
  Layers,
  ListChecks,
  Package,
  Settings,
  Smartphone,
  Terminal,
} from 'lucide-react';

export const APP_ICON_META: Record<
  string,
  { icon: React.ComponentType<{ className?: string }>; bg: string; fg: string }
> = {
  'file-manager': { icon: FolderOpen, bg: 'bg-sky-500/15 dark:bg-sky-500/20', fg: 'text-sky-600 dark:text-sky-400' },
  terminal: { icon: Terminal, bg: 'bg-slate-800/15 dark:bg-slate-700/40', fg: 'text-slate-800 dark:text-slate-200' },
  'code-studio': { icon: Code2, bg: 'bg-indigo-500/15 dark:bg-indigo-500/20', fg: 'text-indigo-600 dark:text-indigo-400' },
  'android-studio': { icon: Smartphone, bg: 'bg-emerald-500/15 dark:bg-emerald-500/20', fg: 'text-emerald-600 dark:text-emerald-400' },
  'git-manager': { icon: GitBranch, bg: 'bg-amber-500/15 dark:bg-amber-500/20', fg: 'text-amber-600 dark:text-amber-400' },
  browser: { icon: Globe, bg: 'bg-blue-500/15 dark:bg-blue-500/20', fg: 'text-blue-600 dark:text-blue-400' },
  'text-editor': { icon: FileText, bg: 'bg-slate-500/15 dark:bg-slate-500/20', fg: 'text-slate-700 dark:text-slate-300' },
  'pdf-viewer': { icon: HardDrive, bg: 'bg-rose-500/15 dark:bg-rose-500/20', fg: 'text-rose-600 dark:text-rose-400' },
  'image-viewer': { icon: ImageIcon, bg: 'bg-cyan-500/15 dark:bg-cyan-500/20', fg: 'text-cyan-600 dark:text-cyan-400' },
  'archive-manager': { icon: Archive, bg: 'bg-orange-500/15 dark:bg-orange-500/20', fg: 'text-orange-600 dark:text-orange-400' },
  'download-manager': { icon: Download, bg: 'bg-teal-500/15 dark:bg-teal-500/20', fg: 'text-teal-600 dark:text-teal-400' },
  calculator: { icon: Calculator, bg: 'bg-slate-500/15 dark:bg-slate-600/30', fg: 'text-slate-700 dark:text-slate-200' },
  notes: { icon: Layers, bg: 'bg-amber-500/15 dark:bg-amber-500/20', fg: 'text-amber-600 dark:text-amber-400' },
  'system-monitor': { icon: Activity, bg: 'bg-emerald-500/15 dark:bg-emerald-500/20', fg: 'text-emerald-600 dark:text-emerald-400' },
  'task-manager': { icon: ListChecks, bg: 'bg-blue-500/15 dark:bg-blue-500/20', fg: 'text-blue-600 dark:text-blue-400' },
  'app-manager': { icon: Package, bg: 'bg-indigo-500/15 dark:bg-indigo-500/20', fg: 'text-indigo-600 dark:text-indigo-400' },
  settings: { icon: Settings, bg: 'bg-slate-500/15 dark:bg-slate-600/30', fg: 'text-slate-700 dark:text-slate-200' },
};

export const AppIcon: React.FC<{ appId: string; size?: 'sm' | 'md' | 'lg' }> = ({ appId, size = 'md' }) => {
  const meta = APP_ICON_META[appId] ?? {
    icon: Package,
    bg: 'bg-slate-500/15',
    fg: 'text-slate-600 dark:text-slate-300',
  };
  const Icon = meta.icon;
  const boxClass =
    size === 'sm'
      ? 'w-7 h-7 rounded-lg'
      : size === 'lg'
        ? 'w-12 h-12 rounded-xl'
        : 'w-9 h-9 rounded-lg';
  const iconClass = size === 'sm' ? 'w-3.5 h-3.5' : size === 'lg' ? 'w-6 h-6' : 'w-4 h-4';

  return (
    <div className={`flex items-center justify-center shrink-0 border border-black/5 dark:border-white/10 ${meta.bg} ${boxClass}`}>
      <Icon className={`${meta.fg} ${iconClass}`} />
    </div>
  );
};
