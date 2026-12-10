import { describe, expect, it } from 'vitest';
import { DIRECTIONS, findTile, findTileByKeyCode, resolveMove, type TileInfo, type TileLayout } from './tileGrid';

const tile = (id: string, col: number, row: number, needsInstrument = false) =>
  ({ id, title: id, shortcutKey: id[0], col, row, needsInstrument });

const LAYOUT: TileLayout = [
  tile('a', 0, 0), tile('b', 1, 0), tile('c', 2, 0), tile('d', 3, 0),
  tile('x', 0, 1, true), tile('y', 1, 1, true),
];
const always = (_tile: TileInfo) => true;
const withoutInstrument = (info: TileInfo) => !info.needsInstrument;
const move = (from: string, key: string, available: (tile: TileInfo) => boolean = always) =>
  resolveMove(LAYOUT, findTile(LAYOUT, from), DIRECTIONS[key], available);

describe('resolveMove', () => {
  it('moves horizontally to the exact neighbour', () => {
    expect(move('c', 'ArrowLeft')).toEqual({ kind: 'moved', tile: findTile(LAYOUT, 'b') });
  });

  it('is blocked at the edges', () => {
    expect(move('d', 'ArrowRight')).toEqual({ kind: 'blocked', reason: 'edge' });
    expect(move('y', 'ArrowRight')).toEqual({ kind: 'blocked', reason: 'edge' });
    expect(move('c', 'ArrowUp')).toEqual({ kind: 'blocked', reason: 'edge' });
    expect(move('x', 'ArrowDown')).toEqual({ kind: 'blocked', reason: 'edge' });
  });

  it('moves vertically to the closest column of a shorter row', () => {
    expect(move('d', 'ArrowDown')).toEqual({ kind: 'moved', tile: findTile(LAYOUT, 'y') });
    expect(move('a', 'ArrowDown')).toEqual({ kind: 'moved', tile: findTile(LAYOUT, 'x') });
  });

  it('reports tiles that need an instrument as unavailable', () => {
    expect(move('b', 'ArrowDown', withoutInstrument)).toEqual({ kind: 'blocked', reason: 'unavailable' });
  });
});

describe('findTileByKeyCode', () => {
  it('maps key codes to tiles', () => {
    expect(findTileByKeyCode(LAYOUT, 'KeyY')?.id).toBe('y');
    expect(findTileByKeyCode(LAYOUT, 'KeyQ')).toBeUndefined();
  });
});
