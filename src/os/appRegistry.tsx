import React from 'react';
import { AndroidStudioApp } from '../applications/android-studio/AndroidStudioApp.tsx';
import { AppManagerApp } from '../applications/app-manager/AppManagerApp.tsx';
import { ArchiveManagerApp } from '../applications/archive-manager/ArchiveManagerApp.tsx';
import { WebBrowserApp } from '../applications/browser/WebBrowserApp.tsx';
import { CalculatorApp } from '../applications/calculator/CalculatorApp.tsx';
import { CodeStudioApp } from '../applications/code-studio/CodeStudioApp.tsx';
import { DownloadManagerApp } from '../applications/download-manager/DownloadManagerApp.tsx';
import { FileManagerApp } from '../applications/file-manager/FileManagerApp.tsx';
import { GitManagerApp } from '../applications/git-manager/GitManagerApp.tsx';
import { ImageViewerApp } from '../applications/image-viewer/ImageViewerApp.tsx';
import { NotesApp } from '../applications/notes/NotesApp.tsx';
import { PdfViewerApp } from '../applications/pdf-viewer/PdfViewerApp.tsx';
import { SettingsApp } from '../applications/settings/SettingsApp.tsx';
import { SystemMonitorApp } from '../applications/system-monitor/SystemMonitorApp.tsx';
import { TaskManagerApp } from '../applications/task-manager/TaskManagerApp.tsx';
import { TerminalApp } from '../applications/terminal/TerminalApp.tsx';
import { TextEditorApp } from '../applications/text-editor/TextEditorApp.tsx';

export type NimbusAppRenderer = (payload?: Record<string, unknown>) => React.ReactNode;

export const APP_REGISTRY: Record<string, NimbusAppRenderer> = {
  'file-manager': (payload) => <FileManagerApp launchPayload={payload} />,
  terminal: (payload) => <TerminalApp launchPayload={payload} />,
  'code-studio': (payload) => <CodeStudioApp launchPayload={payload} />,
  'android-studio': () => <AndroidStudioApp />,
  'git-manager': () => <GitManagerApp />,
  browser: () => <WebBrowserApp />,
  'text-editor': (payload) => <TextEditorApp launchPayload={payload} />,
  'pdf-viewer': (payload) => <PdfViewerApp launchPayload={payload} />,
  'image-viewer': (payload) => <ImageViewerApp launchPayload={payload} />,
  'archive-manager': (payload) => <ArchiveManagerApp launchPayload={payload} />,
  'download-manager': () => <DownloadManagerApp />,
  calculator: () => <CalculatorApp />,
  notes: () => <NotesApp />,
  'system-monitor': () => <SystemMonitorApp />,
  'task-manager': () => <TaskManagerApp />,
  'app-manager': () => <AppManagerApp />,
  settings: () => <SettingsApp />,
};

export function renderNimbusApp(appId: string, payload?: Record<string, unknown>): React.ReactNode {
  const renderer = APP_REGISTRY[appId];
  if (!renderer) {
    return (
      <div className="h-full flex items-center justify-center p-6 text-xs text-slate-500">
        Application module &ldquo;{appId}&rdquo; is not registered.
      </div>
    );
  }
  return renderer(payload);
}
