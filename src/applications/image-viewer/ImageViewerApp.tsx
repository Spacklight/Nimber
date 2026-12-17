import React, { useEffect, useRef, useState } from 'react';
import { RotateCw, Upload, ZoomIn, ZoomOut } from 'lucide-react';
import { nimbusApi } from '../../os/api.ts';
import { WALLPAPERS } from '../../os/wallpapers.ts';

export const ImageViewerApp: React.FC<{ launchPayload?: Record<string, unknown> }> = ({ launchPayload }) => {
  const [images, setImages] = useState(
    WALLPAPERS.filter((w) => w.imageUrl).map((w) => ({ title: w.name, url: w.imageUrl! }))
  );
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (typeof launchPayload?.filePath === 'string') {
      nimbusApi
        .readFile(launchPayload.filePath)
        .then((res) => {
          try {
            const parsed = JSON.parse(res.file.content_preview) as { title?: string; assetUrl?: string };
            if (parsed.assetUrl) {
              setImages((prev) => {
                const idx = prev.findIndex((i) => i.url === parsed.assetUrl);
                if (idx >= 0) {
                  setSelectedIdx(idx);
                  return prev;
                }
                setSelectedIdx(prev.length);
                return [...prev, { title: parsed.title || res.file.name, url: parsed.assetUrl! }];
              });
            }
          } catch {
            // ignore non-json metadata
          }
        })
        .catch(() => {});
    }
  }, [launchPayload?.filePath]);

  const current = images[selectedIdx] ?? images[0];

  return (
    <div className="h-full flex flex-col bg-slate-950 text-slate-100 text-xs">
      <div className="px-3 py-2 flex items-center justify-between gap-2 bg-slate-900 border-b border-slate-800">
        <select
          value={selectedIdx}
          onChange={(e) => {
            setSelectedIdx(Number(e.target.value));
            setZoom(1);
            setRotation(0);
          }}
          className="px-2.5 py-1 rounded bg-slate-800 border border-slate-700"
        >
          {images.map((img, i) => (
            <option key={img.url} value={i}>{img.title}</option>
          ))}
        </select>

        <div className="flex items-center gap-1">
          <button type="button" onClick={() => setZoom((z) => Math.max(0.25, z - 0.25))} className="p-1.5 rounded hover:bg-slate-800">
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="font-mono px-2">{Math.round(zoom * 100)}%</span>
          <button type="button" onClick={() => setZoom((z) => Math.min(3, z + 0.25))} className="p-1.5 rounded hover:bg-slate-800">
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => setRotation((r) => (r + 90) % 360)} className="p-1.5 rounded hover:bg-slate-800">
            <RotateCw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="ml-2 inline-flex items-center gap-1 px-2.5 py-1 rounded bg-sky-600 text-white"
          >
            <Upload className="w-3.5 h-3.5" /> Open Image
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              const url = URL.createObjectURL(f);
              setImages((prev) => [...prev, { title: f.name, url }]);
              setSelectedIdx(images.length);
            }}
          />
        </div>
      </div>

      <div className="flex-1 overflow-auto flex items-center justify-center p-4">
        {current && (
          <img
            src={current.url}
            alt={current.title}
            referrerPolicy="no-referrer"
            style={{ transform: `scale(${zoom}) rotate(${rotation}deg)` }}
            className="max-w-full max-h-full object-contain transition-transform duration-150 rounded"
          />
        )}
      </div>
    </div>
  );
};
