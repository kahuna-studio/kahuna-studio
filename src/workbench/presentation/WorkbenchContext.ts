import { createContext, useContext, useEffect } from 'react';
import type { TileLayout } from './tile-world/tileGrid';
import type { Notifier } from './status-bar/useStatus';

export interface WorkbenchApi {
  layout: TileLayout;
  activeTileId: string;
  show: (id: string) => void;
  /** Keeps the user on a tile until the returned function is called. Prefer `useNavigationLock`. */
  lockNavigation: (tileId: string, reason: string) => () => void;
  notify: Notifier;
}

export const WorkbenchContext = createContext<WorkbenchApi | null>(null);

/** Access to navigation and status for views hosted in the workbench. */
export function useWorkbench(): WorkbenchApi {
  const workbench = useContext(WorkbenchContext);
  if (!workbench) throw new Error('useWorkbench must be used inside <Workbench>');
  return workbench;
}

/**
 * While `locked`, keyboard navigation cannot leave the tile `tileId`; the status bar shows `reason`.
 * The lock ends when `locked` turns false or the calling view unmounts. Tiles that are shown
 * through `show`, e.g. after an instrument was closed, are not affected.
 */
export function useNavigationLock(tileId: string, locked: boolean, reason: string) {
  const { lockNavigation } = useWorkbench();

  useEffect(() => (locked ? lockNavigation(tileId, reason) : undefined), [lockNavigation, tileId, locked, reason]);
}
