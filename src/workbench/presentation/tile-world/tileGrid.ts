/* The tile grid: where views sit and how keyboard navigation moves between them.
   Pure functions; the concrete layout is defined by the composition root. */

/** What a context declares about its view. */
export interface TileInfo {
  id: string;
  title: string;
  /** Letter that opens this tile together with the modifier key. */
  shortcutKey: string;
  needsInstrument: boolean;
}

/** A tile placed in the grid. */
export interface TilePlacement extends TileInfo {
  col: number;
  row: number;
}

export type TileLayout = readonly TilePlacement[];

export type DirectionName = 'left' | 'right' | 'up' | 'down';

export interface Direction {
  name: DirectionName;
  dx: number;
  dy: number;
  /** Phrase for status messages: "Nothing to the left". */
  where: string;
}

export type MoveResult =
  | { kind: 'moved'; tile: TilePlacement }
  | { kind: 'blocked'; reason: 'edge' | 'unavailable' };

/** Keyed by KeyboardEvent.code. */
export const DIRECTIONS: Readonly<Record<string, Direction>> = {
  ArrowLeft: { name: 'left', dx: -1, dy: 0, where: 'to the left' },
  ArrowRight: { name: 'right', dx: 1, dy: 0, where: 'to the right' },
  ArrowUp: { name: 'up', dx: 0, dy: -1, where: 'above' },
  ArrowDown: { name: 'down', dx: 0, dy: 1, where: 'below' },
};

export function findTile(layout: TileLayout, id: string): TilePlacement {
  const tile = layout.find((candidate) => candidate.id === id);
  if (!tile) throw new Error(`Unknown tile: ${id}`);
  return tile;
}

/** Matches a KeyboardEvent.code like "KeyO" against the tiles' shortcut letters. */
export function findTileByKeyCode(layout: TileLayout, code: string): TilePlacement | undefined {
  return layout.find((tile) => code === `Key${tile.shortcutKey.toUpperCase()}`);
}

export function resolveMove(
  layout: TileLayout,
  from: TilePlacement,
  direction: Direction,
  isAvailable: (tile: TileInfo) => boolean,
): MoveResult {
  const target = findNeighbour(layout, from, direction);
  if (!target) return { kind: 'blocked', reason: 'edge' };
  if (!isAvailable(target)) return { kind: 'blocked', reason: 'unavailable' };
  return { kind: 'moved', tile: target };
}

/* Horizontal moves need an exact neighbour. Vertical moves land on the tile in the
   target row whose column is closest, since rows may have different lengths. */
function findNeighbour(layout: TileLayout, from: TilePlacement, { dx, dy }: Direction) {
  if (dy === 0) {
    return layout.find((tile) => tile.row === from.row && tile.col === from.col + dx);
  }
  return closestByColumn(layout.filter((tile) => tile.row === from.row + dy), from.col);
}

function closestByColumn(tiles: TilePlacement[], col: number): TilePlacement | undefined {
  return tiles.reduce<TilePlacement | undefined>(
    (best, tile) => (!best || Math.abs(tile.col - col) < Math.abs(best.col - col) ? tile : best),
    undefined,
  );
}
