import type { TileInfo } from '../../workbench';

/** One view for everything around instruments: library, creation and the loaded instrument. */
export const instrumentTile: TileInfo = {
  id: 'instrument',
  title: 'Instrument',
  shortcutKey: 'i',
  needsInstrument: false,
};
