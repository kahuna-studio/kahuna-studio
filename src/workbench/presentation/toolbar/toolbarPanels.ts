import { createContext, useContext, useMemo } from 'react';

/** Which of the panels below the toolbar is open; there is room for one only. */
export interface ToolbarPanels {
  openPanel: string | null;
  setOpenPanel: (update: (openPanel: string | null) => string | null) => void;
}

export const ToolbarPanelsContext = createContext<ToolbarPanels | null>(null);

export interface ToolbarPanel {
  open: boolean;
  /** Opens this panel and closes the one that is open. */
  show: () => void;
  /** Closes this panel; another open one stays. */
  hide: () => void;
  toggle: () => void;
}

/** The panel `id` of a toolbar control. Its look comes from the class `toolbar-panel`. */
export function useToolbarPanel(id: string): ToolbarPanel {
  const panels = useContext(ToolbarPanelsContext);
  if (!panels) throw new Error('useToolbarPanel must be used inside the toolbar');
  const { openPanel, setOpenPanel } = panels;
  const actions = useMemo(() => ({
    show: () => setOpenPanel(() => id),
    hide: () => setOpenPanel((current) => (current === id ? null : current)),
    toggle: () => setOpenPanel((current) => (current === id ? null : id)),
  }), [id, setOpenPanel]);

  return useMemo(() => ({ open: openPanel === id, ...actions }), [openPanel, id, actions]);
}
