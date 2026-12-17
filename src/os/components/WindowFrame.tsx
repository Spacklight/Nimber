import React, { useRef } from 'react';
import { Maximize2, Minimize2, Minus, PanelLeft, PanelRight, X } from 'lucide-react';
import { useOS, type WindowInstance } from '../OSContext.tsx';
import { AppIcon } from './AppIcon.tsx';

interface WindowFrameProps {
  win: WindowInstance;
  children: React.ReactNode;
}

export const WindowFrame: React.FC<WindowFrameProps> = ({ win, children }) => {
  const {
    activeWindowId,
    focusWindow,
    closeWindow,
    minimizeWindow,
    toggleMaximizeWindow,
    snapWindow,
    moveWindow,
    resizeWindow,
  } = useOS();

  const isActive = activeWindowId === win.id;
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const resizeRef = useRef<{
    dir: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
  } | null>(null);

  if (win.minimized) return null;

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  const isMobile = vw < 768;

  const topOffset = 40;
  const bottomOffset = 56;

  let style: React.CSSProperties;
  if (isMobile || win.snap === 'maximized') {
    style = {
      left: 0,
      top: topOffset,
      width: vw,
      height: vh - topOffset - bottomOffset,
      zIndex: win.zIndex,
    };
  } else if (win.snap === 'left') {
    style = {
      left: 8,
      top: topOffset + 8,
      width: Math.floor(vw / 2) - 12,
      height: vh - topOffset - bottomOffset - 16,
      zIndex: win.zIndex,
    };
  } else if (win.snap === 'right') {
    style = {
      left: Math.floor(vw / 2) + 4,
      top: topOffset + 8,
      width: Math.floor(vw / 2) - 12,
      height: vh - topOffset - bottomOffset - 16,
      zIndex: win.zIndex,
    };
  } else {
    style = {
      left: win.x,
      top: win.y,
      width: win.width,
      height: win.height,
      zIndex: win.zIndex,
    };
  }

  const handleTitlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    focusWindow(win.id);
    if (isMobile || win.snap === 'maximized') return;

    const target = e.currentTarget;
    target.setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: win.x,
      origY: win.y,
    };

    const onMove = (ev: PointerEvent) => {
      if (!dragRef.current) return;
      const dx = ev.clientX - dragRef.current.startX;
      const dy = ev.clientY - dragRef.current.startY;
      const nextX = Math.max(-win.width + 120, Math.min(vw - 120, dragRef.current.origX + dx));
      const nextY = Math.max(topOffset, Math.min(vh - bottomOffset - 40, dragRef.current.origY + dy));
      moveWindow(win.id, nextX, nextY);
    };

    const onUp = (ev: PointerEvent) => {
      if (ev.clientX <= 12) {
        snapWindow(win.id, 'left');
      } else if (ev.clientX >= vw - 12) {
        snapWindow(win.id, 'right');
      } else if (ev.clientY <= topOffset + 6) {
        snapWindow(win.id, 'maximized');
      }
      dragRef.current = null;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleResizePointerDown = (dir: string) => (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    focusWindow(win.id);
    if (isMobile || win.snap === 'maximized') return;

    resizeRef.current = {
      dir,
      startX: e.clientX,
      startY: e.clientY,
      origX: win.x,
      origY: win.y,
      origW: win.width,
      origH: win.height,
    };

    const onMove = (ev: PointerEvent) => {
      if (!resizeRef.current) return;
      const r = resizeRef.current;
      const dx = ev.clientX - r.startX;
      const dy = ev.clientY - r.startY;

      let nextW = r.origW;
      let nextH = r.origH;
      let nextX = r.origX;
      let nextY = r.origY;

      if (r.dir.includes('e')) nextW = Math.max(320, r.origW + dx);
      if (r.dir.includes('s')) nextH = Math.max(240, r.origH + dy);
      if (r.dir.includes('w')) {
        const w = Math.max(320, r.origW - dx);
        nextX = r.origX + (r.origW - w);
        nextW = w;
      }
      if (r.dir.includes('n')) {
        const h = Math.max(240, r.origH - dy);
        nextY = Math.max(topOffset, r.origY + (r.origH - h));
        nextH = h;
      }
      resizeWindow(win.id, nextW, nextH, nextX, nextY);
    };

    const onUp = () => {
      resizeRef.current = null;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  return (
    <section
      role="dialog"
      aria-label={win.title}
      style={style}
      onMouseDown={() => focusWindow(win.id)}
      className={`fixed flex flex-col overflow-hidden transition-shadow duration-150 ${
        win.snap === 'maximized' || isMobile ? 'rounded-none' : 'rounded-xl'
      } border ${
        isActive
          ? 'border-slate-300 dark:border-slate-700 shadow-2xl ring-1 ring-black/5 dark:ring-white/10'
          : 'border-slate-200/80 dark:border-slate-800/80 shadow-lg opacity-[0.97]'
      } bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl text-slate-900 dark:text-slate-100`}
    >
      {/* Title Bar */}
      <div
        onPointerDown={handleTitlePointerDown}
        onDoubleClick={() => toggleMaximizeWindow(win.id)}
        className={`h-11 px-3 flex items-center justify-between select-none shrink-0 border-b ${
          isActive
            ? 'bg-slate-50/90 dark:bg-slate-900/95 border-slate-200 dark:border-slate-800'
            : 'bg-slate-100/80 dark:bg-slate-950/70 border-slate-200/70 dark:border-slate-800/70'
        } cursor-grab active:cursor-grabbing`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <AppIcon appId={win.appId} size="sm" />
          <span className="text-xs font-semibold tracking-tight truncate font-display">{win.title}</span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {!isMobile && (
            <>
              <button
                type="button"
                title="Snap Left"
                onClick={() => snapWindow(win.id, win.snap === 'left' ? 'none' : 'left')}
                className="w-7 h-7 rounded-md flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
              >
                <PanelLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                title="Snap Right"
                onClick={() => snapWindow(win.id, win.snap === 'right' ? 'none' : 'right')}
                className="w-7 h-7 rounded-md flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
              >
                <PanelRight className="w-3.5 h-3.5" />
              </button>
            </>
          )}
          <button
            type="button"
            title="Minimize"
            onClick={() => minimizeWindow(win.id)}
            className="w-7 h-7 rounded-md flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title={win.snap === 'maximized' ? 'Restore' : 'Maximize'}
            onClick={() => toggleMaximizeWindow(win.id)}
            className="w-7 h-7 rounded-md flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
          >
            {win.snap === 'maximized' ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            title="Close"
            onClick={() => closeWindow(win.id)}
            className="w-7 h-7 rounded-md flex items-center justify-center text-slate-500 hover:text-white hover:bg-rose-600 dark:text-slate-400 dark:hover:text-white dark:hover:bg-rose-600 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Application Viewport */}
      <div className="flex-1 min-h-0 overflow-hidden bg-white dark:bg-slate-950">{children}</div>

      {/* Resize Handles */}
      {!isMobile && win.snap === 'none' && (
        <>
          <div onPointerDown={handleResizePointerDown('e')} className="absolute top-3 right-0 bottom-3 w-1.5 cursor-ew-resize" />
          <div onPointerDown={handleResizePointerDown('s')} className="absolute left-3 right-3 bottom-0 h-1.5 cursor-ns-resize" />
          <div onPointerDown={handleResizePointerDown('w')} className="absolute top-3 left-0 bottom-3 w-1.5 cursor-ew-resize" />
          <div onPointerDown={handleResizePointerDown('se')} className="absolute right-0 bottom-0 w-3.5 h-3.5 cursor-nwse-resize" />
          <div onPointerDown={handleResizePointerDown('sw')} className="absolute left-0 bottom-0 w-3.5 h-3.5 cursor-nesw-resize" />
        </>
      )}
    </section>
  );
};
