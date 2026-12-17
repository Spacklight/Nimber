import React from 'react';
import { Layers } from 'lucide-react';
import { renderNimbusApp } from './os/appRegistry.tsx';
import { DesktopShell } from './os/components/DesktopShell.tsx';
import { WindowFrame } from './os/components/WindowFrame.tsx';
import { OSProvider, useOS } from './os/OSContext.tsx';

const NimbusDesktop: React.FC = () => {
  const { booting, windows, currentDesktop } = useOS();

  if (booting) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-slate-950 text-slate-100 gap-3">
        <Layers className="w-8 h-8 text-sky-400" />
        <div className="font-display text-sm font-semibold tracking-tight">Nimbus OS</div>
        <div className="text-xs text-slate-400">Initializing personal Cloudflare workspace...</div>
      </div>
    );
  }

  const visibleWindows = windows.filter((w) => w.desktopIndex === currentDesktop);

  return (
    <DesktopShell>
      {visibleWindows.map((win) => (
        <WindowFrame key={win.id} win={win}>
          {renderNimbusApp(win.appId, win.launchPayload)}
        </WindowFrame>
      ))}
    </DesktopShell>
  );
};

export default function App() {
  return (
    <OSProvider>
      <NimbusDesktop />
    </OSProvider>
  );
}
