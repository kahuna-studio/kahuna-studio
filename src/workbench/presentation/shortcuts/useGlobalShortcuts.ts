import { useEffect } from 'react';
import { DIRECTIONS, findTileByKeyCode, type Direction, type TileLayout } from '../tile-world/tileGrid';

interface ShortcutHandlers {
  onMove: (direction: Direction) => void;
  onGoTo: (id: string) => void;
}

/** Modifier + arrow keys move between tiles, modifier + letter jumps to a tile. */
export function useGlobalShortcuts(layout: TileLayout, { onMove, onGoTo }: ShortcutHandlers) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!isModifierOnly(event)) return;

      const direction = DIRECTIONS[event.code];
      const tile = direction ? undefined : findTileByKeyCode(layout, event.code);
      if (!direction && !tile) return;

      event.preventDefault();
      if (event.repeat) return;

      if (direction) onMove(direction);
      else if (tile) onGoTo(tile.id);
    };

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [layout, onMove, onGoTo]);
}

function isModifierOnly(event: KeyboardEvent): boolean {
  return event.altKey && !event.ctrlKey && !event.metaKey;
}
