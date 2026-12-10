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
  | { reason: 'unavailable' };

export interface TileNavigation {
  currentTile: TilePlacement;
  /** Moves to the neighbouring tile, or reports why that is not possible. */
  move: (direction: Direction) => void;
  /** Jumps to a tile, or reports that it is unavailable. */
  goTo: (id: string) => void;
  /** Shows a tile without checking availability, e.g. in reaction to a domain event. */
  show: (id: string) => void;
}

/** `isAvailable` and `onBlocked` should be stable (useCallback). */
export function useTileNavigation(
  layout: TileLayout,
  startTileId: string,
  isAvailable: (tile: TileInfo) => boolean,
  onBlocked: (blocked: BlockedMove) => void,
): TileNavigation {
  const [currentTileId, setCurrentTileId] = useState(startTileId);
  const currentTile = findTile(layout, currentTileId);

  const move = useCallback((direction: Direction) => {
    const result = resolveMove(layout, currentTile, direction, isAvailable);
    if (result.kind === 'moved') setCurrentTileId(result.tile.id);
    else if (result.reason === 'edge') onBlocked({ reason: 'edge', direction });
    else onBlocked({ reason: 'unavailable' });
  }, [layout, currentTile, isAvailable, onBlocked]);

  const goTo = useCallback((id: string) => {
    if (id === currentTile.id) return;
    if (isAvailable(findTile(layout, id))) setCurrentTileId(id);
    else onBlocked({ reason: 'unavailable' });
  }, [layout, currentTile, isAvailable, onBlocked]);

  return { currentTile, move, goTo, show: setCurrentTileId };
}
