import { createContext, useContext } from 'react';
import type { TileLayout } from './tileGrid';
import type { Notifier } from './useStatus';

export interface WorkbenchApi {
  layout: TileLayout;
  activeTileId: string;
  show: (id: string) => void;
  notify: Notifier;
}

export const WorkbenchContext = createContext<WorkbenchApi | null>(null);

/** Access to navigation and status for views hosted in the workbench. */
export function useWorkbench(): WorkbenchApi {
  const workbench = useContext(WorkbenchContext);
  if (!workbench) throw new Error('useWorkbench must be used inside <Workbench>');
  return workbench;
}
