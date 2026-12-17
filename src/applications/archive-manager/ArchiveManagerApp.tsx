import React, { useEffect, useState } from 'react';
import JSZip from 'jszip';
import { Archive, FolderOutput, PackagePlus } from 'lucide-react';
import type { VirtualFile } from '../../../shared/types.ts';
import { nimbusApi } from '../../os/api.ts';
import { useOS } from '../../os/OSContext.tsx';

export const ArchiveManagerApp: React.FC<{ launchPayload?: Record<string, unknown> }> = ({ launchPayload }) => {
  const { addNotification } = useOS();
  const [archives, setArchives] = useState<VirtualFile[]>([]);
  const [selectedArchive, setSelectedArchive] = useState<string>(
    typeof launchPayload?.archivePath === 'string' ? launchPayload.archivePath : ''
  );
  const [entries, setEntries] = useState<Array<{ name: string; dir: boolean }>>([]);
  const [sourceDir, setSourceDir] = useState('/home/owner/Projects/telemetry-analyzer');
  const [extractDir, setExtractDir] = useState('/home/owner/Temporary/extracted');

  const loadArchives = async () => {
    const res = await nimbusApi.listFiles(undefined, '.zip');
    const zips = res.files.filter((f) => f.name.toLowerCase().endsWith('.zip'));
    setArchives(zips);
    if (!selectedArchive && zips[0]) setSelectedArchive(zips[0].path);
  };

  useEffect(() => {
    loadArchives();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!selectedArchive) {
      setEntries([]);
      return;
    }
    nimbusApi
      .readFile(selectedArchive)
      .then(async (res) => {
        const zip = await JSZip.loadAsync(res.file.content_preview, { base64: true });
        setEntries(Object.values(zip.files).map((f) => ({ name: f.name, dir: f.dir })));
      })
      .catch(() => setEntries([]));
  }, [selectedArchive]);

  const handlePack = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await nimbusApi.zipFolder(sourceDir);
    addNotification({ title: 'Archive Packed', message: `${res.file.path} (${res.entries} files)`, severity: 'success' });
    setSelectedArchive(res.file.path);
    await loadArchives();
  };

  const handleExtract = async () => {
    if (!selectedArchive) return;
    const res = await nimbusApi.unzipArchive(selectedArchive, extractDir);
    addNotification({ title: 'Archive Extracted', message: `${res.extracted.length} files unpacked to ${extractDir}`, severity: 'success' });
  };

  return (
    <div className="h-full flex flex-col bg-white dark:bg-slate-950 text-xs p-4 space-y-4 overflow-y-auto">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <form onSubmit={handlePack} className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2">
          <div className="font-semibold font-display flex items-center gap-1.5">
            <PackagePlus className="w-4 h-4 text-sky-500" /> Pack Folder to ZIP
          </div>
          <input
            type="text"
            value={sourceDir}
            onChange={(e) => setSourceDir(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-800 bg-transparent font-mono"
          />
          <button type="submit" className="px-3 py-1.5 rounded bg-sky-600 text-white font-medium">Create ZIP</button>
        </form>

        <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2">
          <div className="font-semibold font-display flex items-center gap-1.5">
            <FolderOutput className="w-4 h-4 text-emerald-500" /> Extract Selected Archive
          </div>
          <input
            type="text"
            value={extractDir}
            onChange={(e) => setExtractDir(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-800 bg-transparent font-mono"
          />
          <button
            type="button"
            disabled={!selectedArchive}
            onClick={handleExtract}
            className="px-3 py-1.5 rounded bg-emerald-600 text-white font-medium disabled:opacity-40"
          >
            Extract Archive
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-[200px] grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden flex flex-col">
          <div className="px-3 py-2 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 font-semibold">
            Workspace ZIP Archives ({archives.length})
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800">
            {archives.length === 0 ? (
              <div className="p-4 text-slate-500">No ZIP files in workspace yet. Pack a folder above to create one.</div>
            ) : (
              archives.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setSelectedArchive(a.path)}
                  className={`w-full px-3 py-2 text-left flex items-center gap-2 ${
                    selectedArchive === a.path ? 'bg-sky-50 dark:bg-sky-950/40 font-medium' : ''
                  }`}
                >
                  <Archive className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                  <span className="font-mono truncate">{a.path}</span>
                </button>
              ))
            )}
          </div>
        </div>

        <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden flex flex-col">
          <div className="px-3 py-2 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 font-semibold">
            Archive Contents ({entries.length})
          </div>
          <div className="flex-1 overflow-y-auto p-2 font-mono text-[11px] space-y-1">
            {entries.length === 0 ? (
              <div className="p-2 text-slate-500">Select an archive to inspect entries.</div>
            ) : (
              entries.map((entry) => (
                <div key={entry.name} className="px-2 py-1 rounded bg-slate-50 dark:bg-slate-900/60">
                  {entry.dir ? '[DIR] ' : ''}{entry.name}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
