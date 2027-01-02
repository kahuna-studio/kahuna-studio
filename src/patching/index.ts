/* Public API of the patching context (core domain). */

export type { PatchChanged, PatchingEvent } from './domain/events';
export type { PatchDocument, PatchNode, Edge, PortReference, DefaultValue, Parameter } from './domain/Patch';
export type { ParameterStarts } from './domain/Parameters';
export type { ParameterPlayer } from './presentation/parameters/ParameterPlayer';
export type { PatchLayout, Position } from './domain/Layout';
export {
  PatchService,
  type LoadedPatch,
  type NodeMove,
  type PatchCheck,
  type PatchContent,
  type Placement,
  type SaveError,
  type SaveProblem,
} from './application/PatchService';
export type { NodeTemplate } from './domain/NodeTemplate';
export type { PatchRepository, SaveOutcome, StoredPatch } from './application/PatchRepository';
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
export { patchCommands } from './presentation/shortcuts/patchCommands';
