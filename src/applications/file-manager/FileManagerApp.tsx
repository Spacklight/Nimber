import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArrowUp,
  ChevronRight,
  Copy,
  Download,
  File as FileIcon,
  FileCode,
  FilePlus,
  Folder,
  FolderPlus,
  Grid,
  Info,
  List,
  MoveRight,
  Pencil,
  RefreshCw,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import type { VirtualFile } from '../../../shared/types.ts';
import { nimbusApi } from '../../os/api.ts';
import { useOS } from '../../os/OSContext.tsx';

const QUICK_DIRS = [
  { label: 'Desktop', path: '/home/owner/Desktop' },
  { label: 'Documents', path: '/home/owner/Documents' },
  { label: 'Downloads', path: '/home/owner/Downloads' },
  { label: 'Pictures', path: '/home/owner/Pictures' },
  { label: 'Projects', path: '/home/owner/Projects' },
  { label: 'Applications', path: '/home/owner/Applications' },
  { label: 'Android', path: '/home/owner/Android' },
  { label: 'Temporary', path: '/home/owner/Temporary' },
];

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

export const FileManagerApp: React.FC<{ launchPayload?: Record<string, unknown> }> = ({ launchPayload }) => {
  const { openApp, addNotification, recordDownload } = useOS();
  const initialDir =
    typeof launchPayload?.dir === 'string' && launchPayload.dir.startsWith('/home/owner')
      ? launchPayload.dir
      : '/home/owner';

  const [currentDir, setCurrentDir] = useState(initialDir);
  const [items, setItems] = useState<VirtualFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [sortBy, setSortBy] = useState<'name' | 'size' | 'updated'>('name');
  const [typeFilter, setTypeFilter] = useState<'all' | 'folder' | 'file'>('all');
  const [selected, setSelected] = useState<VirtualFile | null>(null);
  const [clipboard, setClipboard] = useState<{ action: 'copy' | 'move'; file: VirtualFile } | null>(null);
  const [showDetails, setShowDetails] = useState(false);

  const [modalMode, setModalMode] = useState<'new-folder' | 'new-file' | 'rename' | 'delete' | null>(null);
  const [modalInput, setModalInput] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadDir = useCallback(async (dir: string, query?: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await nimbusApi.listFiles(query ? undefined : dir, query || undefined);
      setItems(res.files);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load directory');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDir(currentDir, search.trim() || undefined);
  }, [currentDir, search, loadDir]);

  useEffect(() => {
    if (typeof launchPayload?.dir === 'string' && launchPayload.dir.startsWith('/home/owner')) {
      setCurrentDir(launchPayload.dir);
    }
  }, [launchPayload?.dir]);

  const displayedItems = useMemo(() => {
    let list = [...items];
    if (typeFilter !== 'all') {
      list = list.filter((f) => f.type === typeFilter);
    }
    list.sort((a, b) => {
      if (a.type !== b.type) return a.type === 'folder' ? -1 : 1;
      if (sortBy === 'size') return b.size - a.size;
      if (sortBy === 'updated') return b.updated_at.localeCompare(a.updated_at);
      return a.name.localeCompare(b.name);
    });
    return list;
  }, [items, typeFilter, sortBy]);

  const breadcrumbs = useMemo(() => {
    const parts = currentDir.split('/').filter(Boolean);
    return parts.map((part, idx) => ({
      label: part,
      path: '/' + parts.slice(0, idx + 1).join('/'),
    }));
  }, [currentDir]);

  const navigateUp = () => {
    if (currentDir === '/home/owner') return;
    const idx = currentDir.lastIndexOf('/');
    const parent = idx <= 0 ? '/home/owner' : currentDir.slice(0, idx);
    setCurrentDir(parent.startsWith('/home/owner') ? parent : '/home/owner');
    setSelected(null);
  };

  const handleOpenItem = (item: VirtualFile) => {
    if (item.type === 'folder') {
      setSearch('');
      setCurrentDir(item.path);
      setSelected(null);
      return;
    }
    const lower = item.name.toLowerCase();
    if (lower.endsWith('.zip')) {
      openApp('archive-manager', { archivePath: item.path });
    } else if (lower.endsWith('.pdf')) {
      openApp('pdf-viewer', { filePath: item.path });
    } else if (lower.endsWith('.png') || lower.endsWith('.jpg') || lower.endsWith('.jpeg') || lower.endsWith('.webp') || item.path.startsWith('/home/owner/Pictures')) {
      openApp('image-viewer', { filePath: item.path });
    } else if (
      lower.endsWith('.ts') ||
      lower.endsWith('.tsx') ||
      lower.endsWith('.js') ||
      lower.endsWith('.py') ||
      lower.endsWith('.kt') ||
      lower.endsWith('.java') ||
      lower.endsWith('.cpp') ||
      lower.endsWith('.c') ||
      lower.endsWith('.json') ||
      lower.endsWith('.xml') ||
      lower.endsWith('.kts') ||
      lower.endsWith('.yaml') ||
      lower.endsWith('.yml')
    ) {
      openApp('code-studio', { filePath: item.path });
    } else {
      openApp('text-editor', { filePath: item.path });
    }
  };

  const handleModalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (modalMode === 'new-folder') {
        const clean = modalInput.trim().replace(/^\/+/, '');
        if (!clean) return;
        await nimbusApi.createFile({ path: `${currentDir}/${clean}`, type: 'folder' });
      } else if (modalMode === 'new-file') {
        const clean = modalInput.trim().replace(/^\/+/, '');
        if (!clean) return;
        await nimbusApi.createFile({ path: `${currentDir}/${clean}`, type: 'file', content: '' });
      } else if (modalMode === 'rename' && selected) {
        const clean = modalInput.trim().replace(/^\/+/, '');
        if (!clean) return;
        const nextPath = `${selected.parent_path}/${clean}`;
        await nimbusApi.renameOrMoveFile('rename', selected.path, nextPath);
      } else if (modalMode === 'delete' && selected) {
        await nimbusApi.deleteFile(selected.path);
        setSelected(null);
      }
      setModalMode(null);
      setModalInput('');
      await loadDir(currentDir, search.trim() || undefined);
    } catch (err) {
      addNotification({
        title: 'File operation failed',
        message: err instanceof Error ? err.message : 'Operation failed',
        severity: 'error',
      });
    }
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    if (file.size > 5 * 1024 * 1024) {
      addNotification({
        title: 'Upload limit exceeded',
        message: 'Files uploaded through the browser API cannot exceed 5 MB.',
        severity: 'error',
      });
      return;
    }
    try {
      const text = await file.text();
      await nimbusApi.createFile({
        path: `${currentDir}/${file.name}`,
        type: 'file',
        mime_type: file.type || 'text/plain',
        content: text,
      });
      addNotification({ title: 'Uploaded', message: `Saved ${file.name} to ${currentDir}`, severity: 'success' });
      await loadDir(currentDir);
    } catch (err) {
      addNotification({
        title: 'Upload failed',
        message: err instanceof Error ? err.message : 'Could not upload file',
        severity: 'error',
      });
    }
  };

  const handleDownload = (item: VirtualFile) => {
    if (item.type !== 'file') return;
    const url = `/api/v1/files?path=${encodeURIComponent(item.path)}&mode=download`;
    const link = document.createElement('a');
    link.href = url;
    link.download = item.name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    recordDownload({ name: item.name, source: item.path, size: item.size, status: 'completed', url });
  };

  const handleZipCurrentOrSelected = async () => {
    const target = selected && selected.type === 'folder' ? selected.path : currentDir;
    try {
      const res = await nimbusApi.zipFolder(target);
      addNotification({
        title: 'ZIP Archive Created',
        message: `Packed ${res.entries} file(s) into ${res.file.name}`,
        severity: 'success',
      });
      await loadDir(currentDir);
    } catch (err) {
      addNotification({
        title: 'ZIP failed',
        message: err instanceof Error ? err.message : 'Could not create archive',
        severity: 'error',
      });
    }
  };

  const handleUnzipSelected = async () => {
    if (!selected || !selected.name.toLowerCase().endsWith('.zip')) return;
    try {
      const res = await nimbusApi.unzipArchive(selected.path, currentDir);
      addNotification({
        title: 'Archive Extracted',
        message: `Extracted ${res.extracted.length} file(s) into ${currentDir}`,
        severity: 'success',
      });
      await loadDir(currentDir);
    } catch (err) {
      addNotification({
        title: 'Extraction failed',
        message: err instanceof Error ? err.message : 'Could not extract archive',
        severity: 'error',
      });
    }
  };

  const handlePaste = async () => {
    if (!clipboard) return;
    const dest = `${currentDir}/${clipboard.file.name}`;
    try {
      await nimbusApi.renameOrMoveFile(clipboard.action, clipboard.file.path, dest);
      setClipboard(null);
      await loadDir(currentDir);
    } catch (err) {
      addNotification({
        title: 'Paste failed',
        message: err instanceof Error ? err.message : 'Could not paste file',
        severity: 'error',
      });
    }
  };

  return (
    <div className="h-full flex flex-col bg-white dark:bg-slate-950 text-xs">
      {/* Toolbar */}
      <div className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60">
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={navigateUp}
            disabled={currentDir === '/home/owner'}
            title="Up one directory"
            className="p-1.5 rounded-md hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-40"
          >
            <ArrowUp className="w-3.5 h-3.5" />
          </button>

          <nav aria-label="Breadcrumb" className="flex items-center gap-1 overflow-x-auto max-w-md">
            {breadcrumbs.map((b, i) => (
              <React.Fragment key={b.path}>
                {i > 0 && <ChevronRight className="w-3 h-3 text-slate-400 shrink-0" />}
                <button
                  type="button"
                  disabled={b.path === '/home'}
                  onClick={() => {
                    if (b.path.startsWith('/home/owner')) {
                      setSearch('');
                      setCurrentDir(b.path);
                    }
                  }}
                  className="px-1.5 py-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800 font-mono text-[11px] whitespace-nowrap disabled:opacity-60"
                >
                  {b.label}
                </button>
              </React.Fragment>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search files..."
              className="pl-7 pr-2.5 py-1 w-40 sm:w-48 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 outline-none focus:border-sky-500"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              setModalMode('new-folder');
              setModalInput('');
            }}
            className="flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <FolderPlus className="w-3.5 h-3.5" />
            <span>Folder</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setModalMode('new-file');
              setModalInput('');
            }}
            className="flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <FilePlus className="w-3.5 h-3.5" />
            <span>File</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload</span>
          </button>
          <input ref={fileInputRef} type="file" onChange={handleUpload} className="hidden" />

          <button
            type="button"
            onClick={handleZipCurrentOrSelected}
            title="Create ZIP archive"
            className="flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Archive className="w-3.5 h-3.5" />
            <span>ZIP</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode(viewMode === 'list' ? 'grid' : 'list')}
            title="Toggle Grid/List View"
            className="p-1.5 rounded-md border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {viewMode === 'list' ? <Grid className="w-3.5 h-3.5" /> : <List className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => setShowDetails(!showDetails)}
            title="Details Panel"
            className={`p-1.5 rounded-md border border-slate-200 dark:border-slate-800 ${showDetails ? 'bg-sky-600 text-white border-sky-600' : 'hover:bg-slate-100 dark:hover:bg-slate-800'}`}
          >
            <Info className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => loadDir(currentDir, search.trim() || undefined)}
            title="Refresh"
            className="p-1.5 rounded-md border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main Split Body */}
      <div className="flex-1 min-h-0 flex">
        {/* Sidebar */}
        <aside className="hidden sm:flex w-48 shrink-0 flex-col justify-between border-r border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/30 p-2">
          <div className="space-y-0.5">
            <div className="px-2 py-1 text-[11px] font-medium text-slate-500">Home Directories</div>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setCurrentDir('/home/owner');
              }}
              className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-left ${
                currentDir === '/home/owner'
                  ? 'bg-sky-600 text-white font-medium'
                  : 'hover:bg-slate-200/70 dark:hover:bg-slate-800'
              }`}
            >
              <Folder className="w-3.5 h-3.5 shrink-0" />
              <span>owner</span>
            </button>
            {QUICK_DIRS.map((d) => (
              <button
                key={d.path}
                type="button"
                onClick={() => {
                  setSearch('');
                  setCurrentDir(d.path);
                }}
                className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-left ${
                  currentDir === d.path
                    ? 'bg-sky-600 text-white font-medium'
                    : 'hover:bg-slate-200/70 dark:hover:bg-slate-800'
                }`}
              >
                <Folder className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{d.label}</span>
              </button>
            ))}
          </div>

          <div className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 space-y-1">
            <div className="font-medium text-slate-700 dark:text-slate-300">Storage Abstraction</div>
            <div>D1 Metadata + GitHub Repo</div>
            <div>Max inline upload: 5 MB</div>
          </div>
        </aside>

        {/* Directory Listing */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Action / Filter Strip */}
          <div className="px-3 py-1.5 flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-1">
              {(['all', 'folder', 'file'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTypeFilter(t)}
                  className={`px-2 py-0.5 rounded text-[11px] font-medium capitalize ${
                    typeFilter === t
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {t}
                </button>
              ))}
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'name' | 'size' | 'updated')}
                className="ml-2 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-800 bg-transparent text-[11px]"
              >
                <option value="name">Sort: Name</option>
                <option value="size">Sort: Size</option>
                <option value="updated">Sort: Modified</option>
              </select>
            </div>

            {selected && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setModalMode('rename');
                    setModalInput(selected.name);
                  }}
                  title="Rename"
                  className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setClipboard({ action: 'copy', file: selected })}
                  title="Copy"
                  className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setClipboard({ action: 'move', file: selected })}
                  title="Cut / Move"
                  className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <MoveRight className="w-3.5 h-3.5" />
                </button>
                {selected.type === 'file' && (
                  <button
                    type="button"
                    onClick={() => handleDownload(selected)}
                    title="Download"
                    className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                )}
                {selected.name.toLowerCase().endsWith('.zip') && (
                  <button
                    type="button"
                    onClick={handleUnzipSelected}
                    className="px-2 py-0.5 rounded bg-sky-600 text-white text-[11px]"
                  >
                    Extract Here
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setModalMode('delete')}
                  title="Delete"
                  className="p-1 rounded text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {clipboard && (
              <button
                type="button"
                onClick={handlePaste}
                className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[11px] font-medium"
              >
                Paste {clipboard.file.name}
              </button>
            )}
          </div>

          {/* Content View */}
          <div className="flex-1 overflow-y-auto p-2">
            {loading ? (
              <div className="p-8 text-center text-slate-500">Loading directory...</div>
            ) : error ? (
              <div className="p-8 text-center text-rose-500">{error}</div>
            ) : displayedItems.length === 0 ? (
              <div className="p-12 text-center text-slate-500 space-y-2">
                <div>This folder is empty.</div>
                <button
                  type="button"
                  onClick={() => {
                    setModalMode('new-file');
                    setModalInput('notes.txt');
                  }}
                  className="px-3 py-1.5 rounded-md bg-sky-600 text-white font-medium"
                >
                  Create First File
                </button>
              </div>
            ) : viewMode === 'list' ? (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500">
                    <th className="py-1.5 px-2 font-medium">Name</th>
                    <th className="py-1.5 px-2 font-medium">Type</th>
                    <th className="py-1.5 px-2 font-medium text-right">Size</th>
                    <th className="py-1.5 px-2 font-medium text-right hidden md:table-cell">Updated</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-900">
                  {displayedItems.map((item) => {
                    const isSel = selected?.id === item.id;
                    return (
                      <tr
                        key={item.id}
                        onClick={() => setSelected(item)}
                        onDoubleClick={() => handleOpenItem(item)}
                        className={`cursor-pointer transition-colors ${
                          isSel
                            ? 'bg-sky-50 dark:bg-sky-950/40 text-sky-900 dark:text-sky-100'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-900/60'
                        }`}
                      >
                        <td className="py-2 px-2 flex items-center gap-2 font-medium">
                          {item.type === 'folder' ? (
                            <Folder className="w-4 h-4 text-sky-500 shrink-0" />
                          ) : item.mime_type.includes('json') || item.name.endsWith('.py') || item.name.endsWith('.kt') ? (
                            <FileCode className="w-4 h-4 text-indigo-500 shrink-0" />
                          ) : (
                            <FileIcon className="w-4 h-4 text-slate-400 shrink-0" />
                          )}
                          <span className="truncate">{item.name}</span>
                        </td>
                        <td className="py-2 px-2 text-slate-500 font-mono text-[11px]">
                          {item.type === 'folder' ? 'Folder' : item.mime_type}
                        </td>
                        <td className="py-2 px-2 text-right font-mono text-[11px] text-slate-500">
                          {item.type === 'folder' ? '—' : formatBytes(item.size)}
                        </td>
                        <td className="py-2 px-2 text-right font-mono text-[11px] text-slate-500 hidden md:table-cell">
                          {new Date(item.updated_at).toLocaleDateString()}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2">
                {displayedItems.map((item) => {
                  const isSel = selected?.id === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelected(item)}
                      onDoubleClick={() => handleOpenItem(item)}
                      className={`flex flex-col items-center gap-1.5 p-3 rounded-lg border text-center transition-colors ${
                        isSel
                          ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/40'
                          : 'border-transparent hover:bg-slate-100 dark:hover:bg-slate-900'
                      }`}
                    >
                      {item.type === 'folder' ? (
                        <Folder className="w-8 h-8 text-sky-500" />
                      ) : (
                        <FileIcon className="w-8 h-8 text-slate-400" />
                      )}
                      <span className="text-xs font-medium truncate w-full">{item.name}</span>
                      <span className="text-[10px] font-mono text-slate-500">
                        {item.type === 'folder' ? 'Folder' : formatBytes(item.size)}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Optional Details & Preview Pane */}
        {showDetails && selected && (
          <aside className="w-64 shrink-0 border-l border-slate-200 dark:border-slate-800 p-3 space-y-3 overflow-y-auto bg-slate-50/50 dark:bg-slate-900/30">
            <div className="font-semibold font-display truncate">{selected.name}</div>
            <dl className="space-y-1.5 text-[11px]">
              <div>
                <dt className="text-slate-500">Path</dt>
                <dd className="font-mono break-all">{selected.path}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Storage Provider</dt>
                <dd className="font-mono">{selected.storage_provider}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Size</dt>
                <dd className="font-mono">{formatBytes(selected.size)}</dd>
              </div>
              <div>
                <dt className="text-slate-500">MIME</dt>
                <dd className="font-mono">{selected.mime_type}</dd>
              </div>
            </dl>
            {selected.type === 'file' && (
              <>
                <button
                  type="button"
                  onClick={() => handleOpenItem(selected)}
                  className="w-full py-1.5 rounded-md bg-sky-600 text-white font-medium hover:bg-sky-700"
                >
                  Open in App
                </button>
                <div className="p-2 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 font-mono text-[10px] max-h-48 overflow-auto whitespace-pre-wrap">
                  {selected.content_preview?.slice(0, 800) || '(empty file)'}
                </div>
              </>
            )}
          </aside>
        )}
      </div>

      {/* Modal Dialog */}
      {modalMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={handleModalSubmit}
            className="w-full max-w-sm rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3 shadow-2xl"
          >
            <h3 className="text-sm font-semibold font-display">
              {modalMode === 'new-folder' && 'Create Folder'}
              {modalMode === 'new-file' && 'Create File'}
              {modalMode === 'rename' && `Rename ${selected?.name}`}
              {modalMode === 'delete' && `Delete ${selected?.name}?`}
            </h3>
            {modalMode === 'delete' ? (
              <p className="text-xs text-slate-600 dark:text-slate-400">
                This permanently removes {selected?.path} from workspace storage.
              </p>
            ) : (
              <input
                autoFocus
                type="text"
                value={modalInput}
                onChange={(e) => setModalInput(e.target.value)}
                placeholder="Enter name..."
                className="w-full px-3 py-2 rounded-md border border-slate-200 dark:border-slate-800 bg-transparent outline-none focus:border-sky-500"
              />
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                className={`px-3 py-1.5 rounded-md text-white font-medium ${
                  modalMode === 'delete' ? 'bg-rose-600 hover:bg-rose-700' : 'bg-sky-600 hover:bg-sky-700'
                }`}
              >
                {modalMode === 'delete' ? 'Delete' : 'Confirm'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
