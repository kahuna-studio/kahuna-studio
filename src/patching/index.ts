/* Public API of the patching context (core domain). */

export type { PatchDocument, PatchNode, Edge, PortReference } from './domain/Patch';
export { PatchService, type LoadedPatch, type PatchContent } from './application/PatchService';
export type { PatchRepository } from './application/PatchRepository';
export type { PatchCompiler } from './application/PatchCompiler';
export type { Catalog, UnitDescription, PortDescription, InterfaceDescription, MergeDescription } from './domain/Catalog';
export type { Diagnostic } from './domain/Diagnostic';
export { TauriPatchCompiler } from './infrastructure/TauriPatchCompiler';
export { MockPatchCompiler } from './infrastructure/MockPatchCompiler';
export { TauriPatchRepository } from './infrastructure/TauriPatchRepository';
export { MockPatchRepository } from './infrastructure/MockPatchRepository';
export { PatchingContext } from './presentation/PatchingContext';
export { PatchTile } from './presentation/PatchTile';
export { patchTile } from './presentation/tileInfo';
