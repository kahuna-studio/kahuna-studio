import type { Instrument } from '../domain/Instrument';

/** What was found at the path of an instrument: usable, gone, or present but broken. */
export type InstrumentStatus = 'found' | 'missing' | 'invalid';

/** The contents of `instrument.toml`. */
export interface InstrumentMetadata {
  name: string;
  creator: string;
  handle: string;
  version: string;
  libraries: readonly string[];
}

/** A reference to an instrument on disk, e.g. in the "recent" list, with what is known about it. */
export interface InstrumentEntry {
  path: string;
  /** The name of the metadata; the last known name while the metadata cannot be read. */
  name: string;
  status: InstrumentStatus;
  /** Only for status "found". */
  metadata?: InstrumentMetadata;
  /** Only for status "invalid": why the metadata cannot be used. */
  problem?: string;
}

/** Initial values for the "new instrument" form. */
export interface NewInstrumentDefaults {
  directory: string;
  creator: string;
}

/** Port: where instruments are stored. Implemented by the file system adapter (Tauri). */
export interface InstrumentRepository {
  recent(): Promise<InstrumentEntry[]>;
  examples(): Promise<InstrumentEntry[]>;
  exists(location: string): Promise<boolean>;
  load(path: string): Promise<Instrument>;
  save(instrument: Instrument): Promise<void>;
  newInstrumentDefaults(): NewInstrumentDefaults;
}
