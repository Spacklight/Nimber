import React, { useEffect, useState } from 'react';
import { FilePlus, Save, Trash2 } from 'lucide-react';
import type { VirtualFile } from '../../../shared/types.ts';
import { nimbusApi } from '../../os/api.ts';
import { useOS } from '../../os/OSContext.tsx';

export const NotesApp: React.FC = () => {
  const { addNotification } = useOS();
  const [notes, setNotes] = useState<VirtualFile[]>([]);
  const [selected, setSelected] = useState<VirtualFile | null>(null);
  const [body, setBody] = useState('');

  const loadNotes = async () => {
    const res = await nimbusApi.listFiles('/home/owner/Documents');
    const docs = res.files.filter((f) => f.type === 'file');
    setNotes(docs);
    if (!selected && docs[0]) {
      setSelected(docs[0]);
      setBody(docs[0].content_preview || '');
    }
  };

  useEffect(() => {
    loadNotes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleNewNote = async () => {
    const name = `Note-${new Date().toISOString().slice(11, 19).replace(/:/g, '')}.md`;
    const res = await nimbusApi.createFile({
      path: `/home/owner/Documents/${name}`,
      type: 'file',
      mime_type: 'text/markdown',
      content: `# ${name.replace('.md', '')}\n\n`,
    });
    await loadNotes();
    setSelected(res.file);
    setBody(res.file.content_preview);
  };

  const handleSave = async () => {
    if (!selected) return;
    await nimbusApi.saveFile(selected.path, body, 'text/markdown');
    addNotification({ title: 'Note Saved', message: selected.name, severity: 'success' });
    await loadNotes();
  };

  const handleDelete = async (note: VirtualFile) => {
    await nimbusApi.deleteFile(note.path);
    if (selected?.id === note.id) {
      setSelected(null);
      setBody('');
    }
    await loadNotes();
  };

  return (
    <div className="h-full flex bg-white dark:bg-slate-950 text-xs">
      <aside className="w-56 shrink-0 border-r border-slate-200 dark:border-slate-800 flex flex-col">
        <div className="p-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <span className="font-semibold font-display">Documents</span>
          <button
            type="button"
            onClick={handleNewNote}
            className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
            title="New Note"
          >
            <FilePlus className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-900">
          {notes.map((n) => (
            <div
              key={n.id}
              onClick={() => {
                setSelected(n);
                setBody(n.content_preview || '');
              }}
              className={`px-3 py-2.5 flex items-center justify-between cursor-pointer ${
                selected?.id === n.id ? 'bg-sky-50 dark:bg-sky-950/40 font-medium' : 'hover:bg-slate-50 dark:hover:bg-slate-900'
              }`}
            >
              <span className="truncate">{n.name}</span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleDelete(n);
                }}
                className="text-slate-400 hover:text-rose-500"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      </aside>

      <div className="flex-1 flex flex-col">
        {selected ? (
          <>
            <div className="px-4 py-2 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <span className="font-mono text-[11px] text-slate-500">{selected.path}</span>
              <button
                type="button"
                onClick={handleSave}
                className="inline-flex items-center gap-1 px-3 py-1 rounded bg-sky-600 text-white font-medium"
              >
                <Save className="w-3.5 h-3.5" /> Save
              </button>
            </div>
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="flex-1 p-4 bg-transparent text-sm leading-relaxed outline-none resize-none"
            />
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-slate-500">Select or create a note.</div>
        )}
      </div>
    </div>
  );
};
