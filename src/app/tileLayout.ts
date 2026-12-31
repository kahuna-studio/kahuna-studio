import { shortcutsTile, type TileLayout } from '../workbench';
import { settingsTile } from '../settings';
import { instrumentDetailsTile, loadInstrumentsTile } from '../instrument-management';
import { patchTile } from '../patching';
import { exportTile } from '../export';

/* Where each context's view sits in the workbench grid. Row 0: global views,
   row 1: loading instruments, the details of the loaded instrument,
   its patch and its export. */
export const TILE_LAYOUT: TileLayout = [
  { ...loadInstrumentsTile, col: 0, row: 0 },
  { ...settingsTile, col: 1, row: 0 },
  { ...shortcutsTile, col: 2, row: 0 },
  { ...instrumentDetailsTile, col: 0, row: 1 },
  { ...patchTile, col: 1, row: 1 },
  { ...exportTile, col: 2, row: 1 },
];

export const START_TILE_ID = loadInstrumentsTile.id;
