import { shortcutsTile, type TileLayout } from '../workbench';
import { settingsTile } from '../settings';
import { instrumentTile } from '../instrument-management';
import { patchTile } from '../patching';

/* Where each context's view sits in the workbench grid. Row 0: global views,
   row 1: the instrument and its patch. */
export const TILE_LAYOUT: TileLayout = [
  { ...settingsTile, col: 0, row: 0 },
  { ...shortcutsTile, col: 1, row: 0 },
  { ...instrumentTile, col: 0, row: 1 },
  { ...patchTile, col: 1, row: 1 },
];

export const START_TILE_ID = instrumentTile.id;
