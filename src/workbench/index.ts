/* Public API of the workbench: the application frame that hosts the views of all contexts. */

export { Workbench } from './presentation/Workbench';
export { Tile, TileBody } from './presentation/Tile';
export { ShortcutsTile } from './presentation/ShortcutsTile';
export { shortcutsTile } from './presentation/tileInfo';
export { useWorkbench, useNavigationLock, type WorkbenchApi } from './presentation/WorkbenchContext';
export type { TileInfo, TileLayout, TilePlacement } from './presentation/tileGrid';
export type { Notifier } from './presentation/useStatus';
