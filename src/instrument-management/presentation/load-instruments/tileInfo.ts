import type { TileInfo } from '../../../workbench';

/** Where instruments are opened or created: recent instruments, examples, open from disk, new. */
export const loadInstrumentsTile: TileInfo = {
  id: 'load-instruments',
  title: 'Load instruments',
  shortcutKey: 'l',
  needsInstrument: false,
};
