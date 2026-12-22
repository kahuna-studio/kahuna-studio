/* Public API of the patching context (core domain). */

export type { PatchDocument, PatchNode, Edge, PortReference } from './domain/Patch';
export { PatchService, type LoadedPatch } from './application/PatchService';
export type { PatchCompiler } from './application/PatchCompiler';
export type { Catalog, UnitDescription, PortDescription, InterfaceDescription, MergeDescription } from './domain/Catalog';
export type { Diagnostic } from './domain/Diagnostic';
export { TauriPatchCompiler } from './infrastructure/TauriPatchCompiler';
export { MockPatchCompiler } from './infrastructure/MockPatchCompiler';
export { PatchingContext } from './presentation/PatchingContext';
export { PatchTile } from './presentation/PatchTile';
export { patchTile } from './presentation/tileInfo';
