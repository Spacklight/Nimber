import React, { useEffect, useState } from 'react';
import { FilePlus, FolderOpen, Save } from 'lucide-react';
import { nimbusApi } from '../../os/api.ts';
import { useOS } from '../../os/OSContext.tsx';

export const TextEditorApp: React.FC<{ launchPayload?: Record<string, unknown> }> = ({ launchPayload }) => {
  const { addNotification } = useOS();
  const [filePath, setFilePath] = useState(
    typeof launchPayload?.filePath === 'string'
      ? launchPayload.filePath
      : '/home/owner/Desktop/Workspace-Checklist.txt'
  );
  const [content, setContent] = useState('');
  const [savedContent, setSavedContent] = useState('');
  const [loading, setLoading] = useState(true);

  const loadPath = async (p: string) => {
    setLoading(true);
    try {
      const res = await nimbusApi.readFile(p);
      setFilePath(res.file.path);
      setContent(res.file.content_preview || '');
      setSavedContent(res.file.content_preview || '');
    } catch {
      setContent('');
      setSavedContent('');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPath(filePath);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (typeof launchPayload?.filePath === 'string') {
      loadPath(launchPayload.filePath);
    }
  }, [launchPayload?.filePath]);

  const handleSave = async () => {
    try {
      await nimbusApi.saveFile(filePath, content, 'text/plain');
      setSavedContent(content);
      addNotification({ title: 'Saved File', message: filePath, severity: 'success' });
    } catch (err) {
      addNotification({
        title: 'Save Failed',
        message: err instanceof Error ? err.message : 'Unable to save',
        severity: 'error',
      });
    }
  };

  const dirty = content !== savedContent;

  return (
    <div className="h-full flex flex-col bg-white dark:bg-slate-950 text-xs">
      <div className="px-3 py-2 flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900">
        <input
          type="text"
          value={filePath}
          onChange={(e) => setFilePath(e.target.value)}
          className="flex-1 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 font-mono text-[11px]"
        />
        <button
          type="button"
          onClick={() => loadPath(filePath)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <FolderOpen className="w-3.5 h-3.5" /> Open
        </button>
        <button
          type="button"
          onClick={() => {
            setFilePath(`/home/owner/Documents/untitled-${Date.now().toString().slice(-4)}.txt`);
            setContent('');
            setSavedContent('');
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <FilePlus className="w-3.5 h-3.5" /> New
        </button>
        <button
          type="button"
          onClick={handleSave}
          className="inline-flex items-center gap-1 px-3 py-1 rounded bg-sky-600 text-white font-medium hover:bg-sky-700"
        >
          <Save className="w-3.5 h-3.5" /> {dirty ? 'Save*' : 'Save'}
        </button>
      </div>

      {loading ? (
        <div className="p-6 text-slate-500">Loading document...</div>
      ) : (
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          spellCheck={false}
          className="flex-1 w-full p-4 bg-transparent font-mono text-xs leading-relaxed outline-none resize-none"
        />
      )}
    </div>
  );
};
