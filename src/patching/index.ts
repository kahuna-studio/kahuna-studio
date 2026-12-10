/* Public API of the patching context (core domain). */

export type { Patch, PatchNode, Connection, PortRef } from './domain/Patch';
export { PatchService, type LoadedPatch } from './application/PatchService';
export { PatchingContext } from './presentation/PatchingContext';
export { PatchTile } from './presentation/PatchTile';
export { patchTile } from './presentation/tileInfo';
