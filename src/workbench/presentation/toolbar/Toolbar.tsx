import { useMemo, useState, type ReactNode } from 'react';
import type { WindowFrame } from '../../application/WindowFrame';
import { WindowButtons } from './WindowButtons';
import { ToolbarPanelsContext } from './toolbarPanels';
import './Toolbar.css';

interface ToolbarProps {
  windowFrame: WindowFrame;
  children: ReactNode;
}

/** The top bar of the app. It also serves as the title bar: its free area drags the window. */
export function Toolbar({ windowFrame, children }: ToolbarProps) {
  const [openPanel, setOpenPanel] = useState<string | null>(null);
  const panels = useMemo(() => ({ openPanel, setOpenPanel }), [openPanel]);

  // Tauri only drags by the element carrying the attribute, not by its children.
  return (
    <header className={`toolbar ${windowFrame.kind}`} data-tauri-drag-region>
      <div className="logo" data-tauri-drag-region><img src="/toolbar-logo.png" alt="KAHUNA STUDIO" /></div>
      <div className="spacer" data-tauri-drag-region />
      <ToolbarPanelsContext.Provider value={panels}>{children}</ToolbarPanelsContext.Provider>
      {windowFrame.kind === 'toolbar-buttons' && <WindowButtons controls={windowFrame.controls} />}
    </header>
  );
}
