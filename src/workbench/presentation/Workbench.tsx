import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { Toolbar } from './Toolbar';
import { TileWorld } from './TileWorld';
import { StatusBar } from './StatusBar';
import { WorkbenchContext, type WorkbenchApi } from './WorkbenchContext';
import { useTileNavigation, type BlockedMove } from './useTileNavigation';
import { useGlobalShortcuts } from './useGlobalShortcuts';
import { createNavigationLocks } from './navigationLocks';
import { useStatus } from './useStatus';
import type { TileInfo, TileLayout } from './tileGrid';
import './Workbench.css';

interface WorkbenchProps {
  layout: TileLayout;
  startTileId: string;
  /** Name of the loaded instrument; tiles that need one are unavailable while null. */
  instrumentName: string | null;
  /** Status message when the user tries to reach a tile that needs an instrument. */
  instrumentRequiredHint: string;
  toolbar: ReactNode;
  children: ReactNode;
}

/** The application frame: toolbar, navigable tile grid and status bar. */
export function Workbench({
  layout,
  startTileId,
  instrumentName,
  instrumentRequiredHint,
  toolbar,
  children,
}: WorkbenchProps) {
  const status = useStatus(instrumentName ? `Instrument “${instrumentName}” loaded` : 'No instrument loaded');
  const hasInstrument = instrumentName !== null;

  const isAvailable = useCallback(
    (tile: TileInfo) => !tile.needsInstrument || hasInstrument,
    [hasInstrument],
  );

  const { deny } = status;
  const onBlocked = useCallback((blocked: BlockedMove) => {
    if (blocked.reason === 'edge') deny(`Nothing ${blocked.direction.where}`, blocked.direction.name);
    else if (blocked.reason === 'locked') deny(blocked.message, 'shake');
    else deny(instrumentRequiredHint, 'shake');
  }, [deny, instrumentRequiredHint]);

  const [locks] = useState(createNavigationLocks);
  const navigation = useTileNavigation(layout, startTileId, isAvailable, locks.reasonToStay, onBlocked);
  useGlobalShortcuts(layout, { onMove: navigation.move, onGoTo: navigation.goTo });

  const api = useMemo<WorkbenchApi>(() => ({
    layout,
    activeTileId: navigation.currentTile.id,
    show: navigation.show,
    lockNavigation: locks.lock,
    notify: status.notifier,
  }), [layout, navigation.currentTile.id, navigation.show, locks.lock, status.notifier]);

  return (
    <WorkbenchContext.Provider value={api}>
      <div className="app">
        <Toolbar>{toolbar}</Toolbar>
        <TileWorld currentTile={navigation.currentTile} denial={status.denial}>
          {children}
        </TileWorld>
        <StatusBar message={status.message} tone={status.tone} />
      </div>
    </WorkbenchContext.Provider>
  );
}
