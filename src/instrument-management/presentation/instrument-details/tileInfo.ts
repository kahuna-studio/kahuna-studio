import type { TileInfo } from '../../../workbench';

/** The loaded instrument: its details, "save as" and closing it. */
export const instrumentDetailsTile: TileInfo = {
  id: 'instrument-details',
  title: 'Instrument details',
  shortcutKey: 'd',
  needsInstrument: true,
};
