/* Public API of the instrument-management context. Other contexts import only from here. */

export type { Instrument, InstrumentAccess } from './domain/Instrument';
export type {
  InstrumentEvent,
  InstrumentCreated,
  InstrumentOpened,
  InstrumentUpdated,
  InstrumentSavedAs,
  InstrumentClosed,
  InstrumentReference,
} from './domain/events';

export { InstrumentSession, type SessionError } from './application/InstrumentSession';
export { InstrumentQueries } from './application/InstrumentQueries';
export type { FileDialogs } from './application/FileDialogs';
export { MockWorkspace } from './infrastructure/MockWorkspace';
export { TauriWorkspace, type Invoke, type KeyValueStore } from './infrastructure/TauriWorkspace';

export { InstrumentManagementContext } from './presentation/InstrumentManagementContext';
export { LoadInstrumentsTile } from './presentation/LoadInstrumentsTile';
export { InstrumentDetailsTile } from './presentation/InstrumentDetailsTile';
export { loadInstrumentsTile, instrumentDetailsTile } from './presentation/tileInfo';
