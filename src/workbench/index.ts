/* Public API of the workbench: the application frame that hosts the views of all contexts. */

export { Workbench } from './presentation/Workbench';
export { TauriWindowControls } from './infrastructure/TauriWindowControls';
export type { WindowControls, WindowFrame } from './application/WindowFrame';
export { TauriCloseGuard } from './infrastructure/TauriCloseGuard';
export type { CloseGuard } from './application/CloseGuard';
export { useToolbarPanel, type ToolbarPanel } from './presentation/toolbar/toolbarPanels';
export { Tile, TileBody } from './presentation/tile-world/Tile';
export { ShortcutsTile } from './presentation/shortcuts/ShortcutsTile';
export { shortcutsTile } from './presentation/shortcuts/tileInfo';
export { useWorkbench, useNavigationLock, type WorkbenchApi } from './presentation/WorkbenchContext';
export type { TileInfo, TileLayout, TilePlacement } from './presentation/tile-world/tileGrid';
export type { Notifier } from './presentation/status-bar/useStatus';
