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

export { InstrumentSession, type AutoSavedDocument, type ExampleQuestion, type SessionError, type UnsavedWork } from './application/InstrumentSession';
export { InstrumentQueries } from './application/InstrumentQueries';
export type { FileDialogs } from './application/FileDialogs';
export { MockWorkspace } from './infrastructure/MockWorkspace';
export { TauriWorkspace, type Invoke } from './infrastructure/TauriWorkspace';

export { InstrumentManagementContext } from './presentation/shared/InstrumentManagementContext';
export { LoadInstrumentsTile } from './presentation/load-instruments/LoadInstrumentsTile';
export { InstrumentDetailsTile } from './presentation/instrument-details/InstrumentDetailsTile';
export { ExampleQuestionDialog } from './presentation/example-question/ExampleQuestionDialog';
export { loadInstrumentsTile } from './presentation/load-instruments/tileInfo';
export { instrumentDetailsTile } from './presentation/instrument-details/tileInfo';
