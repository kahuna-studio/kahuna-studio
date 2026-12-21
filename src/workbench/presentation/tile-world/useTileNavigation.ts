import { useCallback, useState } from 'react';
import {
  findTile,
  resolveMove,
  type Direction,
  type TileInfo,
  type TileLayout,
  type TilePlacement,
} from './tileGrid';

export type BlockedMove =
  | { reason: 'edge'; direction: Direction }
  | { reason: 'unavailable' }
  | { reason: 'locked'; message: string };

export interface TileNavigation {
  currentTile: TilePlacement;
  /** Moves to the neighbouring tile, or reports why that is not possible. */
  move: (direction: Direction) => void;
  /** Jumps to a tile, or reports why that is not possible. */
  goTo: (id: string) => void;
  /** Shows a tile without any check, e.g. in reaction to a domain event. */
  show: (id: string) => void;
}

/**
 * Leaving the current tile is refused while `reasonToStay` names a reason; `show` is not checked.
 * `isAvailable`, `reasonToStay` and `onBlocked` should be stable (useCallback).
 */
export function useTileNavigation(
  layout: TileLayout,
  startTileId: string,
  isAvailable: (tile: TileInfo) => boolean,
  reasonToStay: (tileId: string) => string | null,
  onBlocked: (blocked: BlockedMove) => void,
): TileNavigation {
  const [currentTileId, setCurrentTileId] = useState(startTileId);
  const currentTile = findTile(layout, currentTileId);

  const leaveFor = useCallback((targetId: string) => {
    const reason = reasonToStay(currentTileId);
    if (reason === null) setCurrentTileId(targetId);
    else onBlocked({ reason: 'locked', message: reason });
  }, [currentTileId, reasonToStay, onBlocked]);

  const move = useCallback((direction: Direction) => {
    const result = resolveMove(layout, currentTile, direction, isAvailable);
    if (result.kind === 'moved') leaveFor(result.tile.id);
    else if (result.reason === 'edge') onBlocked({ reason: 'edge', direction });
    else onBlocked({ reason: 'unavailable' });
  }, [layout, currentTile, isAvailable, leaveFor, onBlocked]);

  const goTo = useCallback((id: string) => {
    if (id === currentTile.id) return;
    if (isAvailable(findTile(layout, id))) leaveFor(id);
    else onBlocked({ reason: 'unavailable' });
  }, [layout, currentTile, isAvailable, leaveFor, onBlocked]);

  return { currentTile, move, goTo, show: setCurrentTileId };
}
