import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Bookmark, ExternalLink, Plus, RotateCw, ShieldCheck, X } from 'lucide-react';
import { validateSafeExternalUrl } from '../../../shared/security.ts';

interface BrowserTab {
  id: string;
  title: string;
  url: string;
}

const BOOKMARKS = [
  { title: 'Cloudflare Docs', url: 'https://developers.cloudflare.com/workers/' },
  { title: 'GitHub Docs', url: 'https://docs.github.com/en/actions' },
  { title: 'Android Developers', url: 'https://developer.android.com/docs' },
  { title: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Cloudflare' },
];

export const WebBrowserApp: React.FC = () => {
  const [tabs, setTabs] = useState<BrowserTab[]>([
    { id: 'b-1', title: 'Cloudflare Workers Docs', url: 'https://developers.cloudflare.com/workers/' },
  ]);
  const [activeId, setActiveId] = useState('b-1');
  const [addressInput, setAddressInput] = useState('https://developers.cloudflare.com/workers/');
  const [urlError, setUrlError] = useState<string | null>(null);
  const [frameKey, setFrameKey] = useState(0);

  const activeTab = tabs.find((t) => t.id === activeId) ?? tabs[0];

  const navigate = (raw: string) => {
    const withProto = raw.startsWith('http://') || raw.startsWith('https://') ? raw : `https://${raw}`;
    try {
      const parsed = validateSafeExternalUrl(withProto);
      setUrlError(null);
      setAddressInput(parsed.toString());
      setTabs((prev) =>
        prev.map((t) =>
          t.id === activeTab.id ? { ...t, url: parsed.toString(), title: parsed.hostname } : t
        )
      );
      setFrameKey((k) => k + 1);
    } catch (err) {
      setUrlError(err instanceof Error ? err.message : 'Invalid URL');
    }
  };

  return (
    <div className="h-full flex flex-col bg-white dark:bg-slate-950 text-xs">
      {/* Tabs */}
      <div className="px-2 pt-1.5 flex items-center gap-1 bg-slate-100 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 overflow-x-auto">
        {tabs.map((tab) => (
          <div
            key={tab.id}
            onClick={() => {
              setActiveId(tab.id);
              setAddressInput(tab.url);
            }}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-t-md cursor-pointer max-w-[180px] ${
              tab.id === activeId
                ? 'bg-white dark:bg-slate-950 font-medium'
                : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <span className="truncate">{tab.title}</span>
            {tabs.length > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  const next = tabs.filter((t) => t.id !== tab.id);
                  setTabs(next);
                  if (activeId === tab.id) {
                    setActiveId(next[0].id);
                    setAddressInput(next[0].url);
                  }
                }}
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        ))}
        <button
          type="button"
          onClick={() => {
            const id = `b-${Date.now()}`;
            setTabs((prev) => [...prev, { id, title: 'New Tab', url: 'https://en.wikipedia.org/wiki/Main_Page' }]);
            setActiveId(id);
            setAddressInput('https://en.wikipedia.org/wiki/Main_Page');
          }}
          className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Address Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          navigate(addressInput);
        }}
        className="px-3 py-2 flex items-center gap-2 border-b border-slate-200 dark:border-slate-800"
      >
        <button type="button" onClick={() => setFrameKey((k) => k + 1)} className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800">
          <ArrowLeft className="w-3.5 h-3.5" />
        </button>
        <button type="button" onClick={() => setFrameKey((k) => k + 1)} className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800">
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
        <button type="button" onClick={() => setFrameKey((k) => k + 1)} className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800">
          <RotateCw className="w-3.5 h-3.5" />
        </button>
        <div className="flex-1 flex items-center gap-2 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
          <input
            type="text"
            value={addressInput}
            onChange={(e) => setAddressInput(e.target.value)}
            className="w-full bg-transparent font-mono outline-none"
          />
        </div>
        <a
          href={activeTab.url}
          target="_blank"
          rel="noreferrer"
          title="Open externally"
          className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </form>

      {/* Bookmarks Bar */}
      <div className="px-3 py-1 flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/30 overflow-x-auto">
        <Bookmark className="w-3 h-3 text-slate-400 shrink-0" />
        {BOOKMARKS.map((bm) => (
          <button
            key={bm.url}
            type="button"
            onClick={() => navigate(bm.url)}
            className="px-2 py-0.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 whitespace-nowrap text-[11px]"
          >
            {bm.title}
          </button>
        ))}
      </div>

      {urlError && (
        <div className="px-3 py-2 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border-b border-rose-200 dark:border-rose-900">
          {urlError}
        </div>
      )}

      {/* Viewport */}
      <div className="flex-1 min-h-0 relative bg-white">
        <iframe
          key={`${activeTab.id}-${frameKey}`}
          src={activeTab.url}
          title={activeTab.title}
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
          className="w-full h-full border-0"
        />
        <div className="absolute bottom-2 right-2 px-2.5 py-1 rounded bg-slate-900/80 text-white text-[10px] backdrop-blur-sm">
          Sites that set X-Frame-Options block embedding; use External Link button if blank.
        </div>
      </div>
    </div>
  );
};
