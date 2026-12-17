import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Editor from '@monaco-editor/react';
import JSZip from 'jszip';
import {
  Download,
  FileCode,
  FlaskConical,
  FolderPlus,
  Hammer,
  Play,
  Save,
  Smartphone,
} from 'lucide-react';
import type { ExecutionJob, VirtualFile } from '../../../shared/types.ts';
import { nimbusApi } from '../../os/api.ts';
import { useOS } from '../../os/OSContext.tsx';

export const AndroidStudioApp: React.FC = () => {
  const { settings, jobs, refreshJobs, githubStatus, addNotification, recordDownload } = useOS();
  const [androidFiles, setAndroidFiles] = useState<VirtualFile[]>([]);
  const [selectedProject, setSelectedProject] = useState('/home/owner/Android/NimbusFieldNotes');
  const [selectedFile, setSelectedFile] = useState<VirtualFile | null>(null);
  const [editorContent, setEditorContent] = useState('');
  const [apiLevel, setApiLevel] = useState('35');
  const [buildVariant, setBuildVariant] = useState<'assembleDebug' | 'assembleRelease' | 'testDebugUnitTest'>('assembleDebug');
  const [activeJob, setActiveJob] = useState<ExecutionJob | null>(null);
  const [showNewWizard, setShowNewWizard] = useState(false);
  const [newProjName, setNewProjName] = useState('NimbusCompanion');
  const [newPkg, setNewPkg] = useState('dev.nimbusos.companion');
  const [newLang, setNewLang] = useState<'kotlin' | 'java'>('kotlin');
  const [busy, setBusy] = useState(false);

  const loadAndroidFiles = useCallback(async () => {
    const res = await nimbusApi.listFiles();
    const list = res.files.filter((f) => f.path.startsWith('/home/owner/Android/'));
    setAndroidFiles(list);
    if (!selectedFile) {
      const mainKt = list.find((f) => f.name === 'MainActivity.kt' || f.name === 'MainActivity.java');
      if (mainKt) {
        setSelectedFile(mainKt);
        setEditorContent(mainKt.content_preview || '');
      }
    }
  }, [selectedFile]);

  useEffect(() => {
    loadAndroidFiles();
  }, [loadAndroidFiles]);

  const projectRoots = useMemo(() => {
    return androidFiles.filter((f) => f.type === 'folder' && f.parent_path === '/home/owner/Android');
  }, [androidFiles]);

  const filesInProject = useMemo(() => {
    return androidFiles.filter((f) => f.type === 'file' && f.path.startsWith(selectedProject + '/'));
  }, [androidFiles, selectedProject]);

  const androidJobs = useMemo(
    () => jobs.filter((j) => j.workflow_type === 'android-build' || j.workflow_type === 'android-test'),
    [jobs]
  );

  const handleSaveFile = async () => {
    if (!selectedFile) return;
    await nimbusApi.saveFile(selectedFile.path, editorContent);
    addNotification({ title: 'Saved', message: selectedFile.name, severity: 'success' });
    await loadAndroidFiles();
  };

  const handleCreateAndroidProject = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newProjName.trim().replace(/[^A-Za-z0-9_-]/g, '');
    if (!cleanName) return;
    const base = `/home/owner/Android/${cleanName}`;
    setBusy(true);
    try {
      await nimbusApi.createFile({ path: base, type: 'folder' });
      await nimbusApi.createFile({ path: `${base}/app`, type: 'folder' });
      await nimbusApi.createFile({ path: `${base}/app/src`, type: 'folder' });
      await nimbusApi.createFile({ path: `${base}/app/src/main`, type: 'folder' });
      await nimbusApi.createFile({ path: `${base}/app/src/main/java`, type: 'folder' });

      await nimbusApi.createFile({
        path: `${base}/settings.gradle.kts`,
        type: 'file',
        mime_type: 'text/x-kotlin',
        content: `rootProject.name = "${cleanName}"\ninclude(":app")\n`,
      });

      await nimbusApi.createFile({
        path: `${base}/app/build.gradle.kts`,
        type: 'file',
        mime_type: 'text/x-kotlin',
        content: `plugins {\n    id("com.android.application")\n    ${newLang === 'kotlin' ? 'id("org.jetbrains.kotlin.android")' : ''}\n}\n\nandroid {\n    namespace = "${newPkg}"\n    compileSdk = 35\n    defaultConfig {\n        applicationId = "${newPkg}"\n        minSdk = 26\n        targetSdk = 35\n        versionCode = 1\n        versionName = "1.0"\n    }\n}\n`,
      });

      await nimbusApi.createFile({
        path: `${base}/app/src/main/AndroidManifest.xml`,
        type: 'file',
        mime_type: 'application/xml',
        content: `<manifest xmlns:android="http://schemas.android.com/apk/res/android">\n    <application android:label="${cleanName}">\n        <activity android:name=".MainActivity" android:exported="true" />\n    </application>\n</manifest>\n`,
      });

      const entryName = newLang === 'kotlin' ? 'MainActivity.kt' : 'MainActivity.java';
      const entryCode =
        newLang === 'kotlin'
          ? `package ${newPkg}\n\nimport android.os.Bundle\nimport androidx.appcompat.app.AppCompatActivity\n\nclass MainActivity : AppCompatActivity() {\n    override fun onCreate(savedInstanceState: Bundle?) {\n        super.onCreate(savedInstanceState)\n    }\n}\n`
          : `package ${newPkg};\n\nimport android.os.Bundle;\nimport androidx.appcompat.app.AppCompatActivity;\n\npublic class MainActivity extends AppCompatActivity {\n    @Override\n    protected void onCreate(Bundle savedInstanceState) {\n        super.onCreate(savedInstanceState);\n    }\n}\n`;

      const createdEntry = await nimbusApi.createFile({
        path: `${base}/app/src/main/java/${entryName}`,
        type: 'file',
        mime_type: newLang === 'kotlin' ? 'text/x-kotlin' : 'text/x-java',
        content: entryCode,
      });

      setSelectedProject(base);
      setSelectedFile(createdEntry.file);
      setEditorContent(entryCode);
      setShowNewWizard(false);
      await loadAndroidFiles();
      addNotification({ title: 'Android Project Created', message: cleanName, severity: 'success' });
    } finally {
      setBusy(false);
    }
  };

  const dispatchAndroidBuild = async (workflow: 'android-build' | 'android-test') => {
    setBusy(true);
    try {
      const res = await nimbusApi.submitExecution({
        workflow_type: workflow,
        command: workflow === 'android-build' ? `./gradlew ${buildVariant}` : `./gradlew connectedDebugAndroidTest (API ${apiLevel})`,
        target_path: selectedProject,
        inputs:
          workflow === 'android-build'
            ? { project_path: selectedProject.replace('/home/owner/', ''), build_variant: buildVariant }
            : { project_path: selectedProject.replace('/home/owner/', ''), api_level: apiLevel },
      });
      setActiveJob(res.job);
      await refreshJobs();
    } catch (err) {
      addNotification({
        title: 'Android workflow failed',
        message: err instanceof Error ? err.message : 'Could not dispatch workflow',
        severity: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadProjectZip = async () => {
    const zip = new JSZip();
    for (const f of filesInProject) {
      const rel = f.path.slice(selectedProject.length + 1);
      zip.file(rel, f.content_preview || '');
    }
    const blob = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedProject.split('/').pop() || 'android-app'}.zip`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    recordDownload({ name: a.download, source: selectedProject, size: blob.size, status: 'completed' });
  };

  return (
    <div className="h-full flex flex-col bg-white dark:bg-slate-950 text-xs">
      {/* Top Android Toolbar */}
      <div className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900">
        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={selectedProject}
            onChange={(e) => setSelectedProject(e.target.value)}
            className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 font-medium"
          >
            {projectRoots.map((p) => (
              <option key={p.id} value={p.path}>
                {p.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setShowNewWizard(true)}
            className="flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <FolderPlus className="w-3.5 h-3.5" />
            <span>New Project</span>
          </button>

          <button
            type="button"
            onClick={handleSaveFile}
            disabled={!selectedFile}
            className="flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <select
            value={buildVariant}
            onChange={(e) => setBuildVariant(e.target.value as typeof buildVariant)}
            className="px-2 py-1 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 font-mono text-[11px]"
          >
            <option value="assembleDebug">assembleDebug (APK)</option>
            <option value="assembleRelease">assembleRelease (APK)</option>
            <option value="testDebugUnitTest">testDebugUnitTest</option>
          </select>

          <button
            type="button"
            disabled={busy}
            onClick={() => dispatchAndroidBuild('android-build')}
            className="flex items-center gap-1 px-3 py-1 rounded bg-emerald-600 text-white hover:bg-emerald-700 font-medium disabled:opacity-50"
          >
            <Hammer className="w-3.5 h-3.5" />
            <span>Build APK</span>
          </button>

          <select
            value={apiLevel}
            onChange={(e) => setApiLevel(e.target.value)}
            className="px-2 py-1 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 font-mono text-[11px]"
          >
            <option value="35">API 35 Emulator</option>
            <option value="34">API 34 Emulator</option>
          </select>

          <button
            type="button"
            disabled={busy}
            onClick={() => dispatchAndroidBuild('android-test')}
            className="flex items-center gap-1 px-3 py-1 rounded bg-sky-600 text-white hover:bg-sky-700 font-medium disabled:opacity-50"
          >
            <FlaskConical className="w-3.5 h-3.5" />
            <span>Emulator Test</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadProjectZip}
            className="flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export ZIP</span>
          </button>
        </div>
      </div>

      {/* Main Split */}
      <div className="flex-1 min-h-0 flex">
        {/* Project File Tree */}
        <aside className="hidden md:flex w-60 shrink-0 flex-col border-r border-slate-200 dark:border-slate-800 p-2 overflow-y-auto space-y-1">
          <div className="px-2 py-1 text-[11px] font-medium text-slate-500">Project Files</div>
          {filesInProject.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                setSelectedFile(f);
                setEditorContent(f.content_preview || '');
              }}
              className={`w-full flex items-center gap-2 px-2 py-1.5 rounded text-left ${
                selectedFile?.path === f.path
                  ? 'bg-emerald-600 text-white'
                  : 'hover:bg-slate-100 dark:hover:bg-slate-900'
              }`}
            >
              <FileCode className="w-3.5 h-3.5 shrink-0" />
              <div className="min-w-0">
                <div className="truncate font-medium">{f.name}</div>
                <div className={`text-[10px] font-mono truncate ${selectedFile?.path === f.path ? 'text-emerald-100' : 'text-slate-500'}`}>
                  {f.path.replace(selectedProject + '/', '')}
                </div>
              </div>
            </button>
          ))}

          <div className="mt-4 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 space-y-1">
            <div className="flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
              <Smartphone className="w-3.5 h-3.5" />
              <span>Emulator Runner Note</span>
            </div>
            <p className="leading-relaxed">
              GitHub Actions runs automated Gradle builds and instrumented emulator test suites on temporary runners and uploads APKs and reports as artifacts.
            </p>
          </div>
        </aside>

        {/* Code Editor + Build Console */}
        <div className="flex-1 min-w-0 flex flex-col">
          <div className="flex-1 min-h-0">
            {selectedFile ? (
              <Editor
                height="100%"
                language={
                  selectedFile.name.endsWith('.xml')
                    ? 'xml'
                    : selectedFile.name.endsWith('.java')
                      ? 'java'
                      : 'kotlin'
                }
                value={editorContent}
                theme={settings.theme === 'dark' ? 'vs-dark' : 'light'}
                onChange={(val) => setEditorContent(val ?? '')}
                options={{ minimap: { enabled: false }, fontSize: 13, fontFamily: "'JetBrains Mono', monospace", automaticLayout: true }}
              />
            ) : (
              <div className="h-full flex items-center justify-center text-slate-500">
                Select an Android source or Gradle file to edit.
              </div>
            )}
          </div>

          <div className="h-48 border-t border-slate-200 dark:border-slate-800 bg-slate-950 text-slate-100 flex flex-col">
            <div className="px-3 py-1.5 flex items-center justify-between border-b border-slate-800 text-[11px]">
              <span className="font-mono">
                Build & Emulator Logs · {githubStatus?.configured ? 'GitHub Actions Connected' : 'Local Validation Mode'}
              </span>
              {activeJob?.github_run_id && (
                <a
                  href={`/api/v1/github/runs/${activeJob.github_run_id}/artifacts`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sky-400 hover:underline flex items-center gap-1"
                >
                  <Play className="w-3 h-3" /> View Artifacts JSON
                </a>
              )}
            </div>
            <div className="flex-1 min-h-0 flex">
              <div className="w-56 border-r border-slate-800 overflow-y-auto divide-y divide-slate-800/70">
                {androidJobs.length === 0 ? (
                  <div className="p-3 text-slate-500">No Android builds yet.</div>
                ) : (
                  androidJobs.map((j) => (
                    <button
                      key={j.id}
                      type="button"
                      onClick={() => setActiveJob(j)}
                      className={`w-full p-2 text-left hover:bg-slate-900 ${activeJob?.id === j.id ? 'bg-slate-900' : ''}`}
                    >
                      <div className="flex items-center justify-between font-mono text-[10px]">
                        <span>{j.workflow_type}</span>
                        <span className={j.status === 'completed' ? 'text-emerald-400' : 'text-amber-400'}>{j.status}</span>
                      </div>
                      <div className="font-mono text-[10px] text-slate-400 truncate">{j.command}</div>
                    </button>
                  ))
                )}
              </div>
              <pre className="flex-1 p-2.5 overflow-auto font-mono text-[11px] whitespace-pre-wrap">
                {activeJob?.logs || 'Submit Build APK or Emulator Test to inspect Gradle logs and outputs.'}
              </pre>
            </div>
          </div>
        </div>
      </div>

      {/* New Android Project Wizard */}
      {showNewWizard && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={handleCreateAndroidProject}
            className="w-full max-w-md rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3 shadow-2xl"
          >
            <h3 className="text-sm font-semibold font-display">Create Android Project</h3>
            <div className="space-y-2">
              <label className="block space-y-1">
                <span className="text-slate-500">Project Name</span>
                <input
                  type="text"
                  value={newProjName}
                  onChange={(e) => setNewProjName(e.target.value)}
                  className="w-full px-3 py-1.5 rounded border border-slate-200 dark:border-slate-800 bg-transparent"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-slate-500">Application ID</span>
                <input
                  type="text"
                  value={newPkg}
                  onChange={(e) => setNewPkg(e.target.value)}
                  className="w-full px-3 py-1.5 rounded border border-slate-200 dark:border-slate-800 bg-transparent font-mono"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-slate-500">Language Template</span>
                <select
                  value={newLang}
                  onChange={(e) => setNewLang(e.target.value as 'kotlin' | 'java')}
                  className="w-full px-3 py-1.5 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
                >
                  <option value="kotlin">Kotlin (AGP 8.7 + Material 3)</option>
                  <option value="java">Java 17 (AGP 8.7 + AppCompat)</option>
                </select>
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowNewWizard(false)} className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-800">Cancel</button>
              <button type="submit" disabled={busy} className="px-3 py-1.5 rounded bg-emerald-600 text-white font-medium">Create Project</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
