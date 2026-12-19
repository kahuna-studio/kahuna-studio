import type { Instrument } from '../domain/Instrument';

/** What was found at the path of an instrument: usable, or present but broken. */
export type InstrumentStatus = 'found' | 'invalid';

/** The contents of `instrument.toml`. */
export interface InstrumentMetadata {
  name: string;
  creator: string;
  handle: string;
  version: string;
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
  parentDirectory: string;
  creator: string;
}

/** Port: where instruments are stored. Implemented by the file system adapter (Tauri). */
export interface InstrumentRepository {
  /** The recently used instruments, newest first. Instruments that no longer exist are removed from the list. */
  recent(): Promise<InstrumentEntry[]>;
  examples(): Promise<InstrumentEntry[]>;
  exists(location: string): Promise<boolean>;
  load(path: string): Promise<Instrument>;
  save(instrument: Instrument): Promise<void>;
  /**
   * Copies everything of the `source` instrument (patch, local units, all other files) to the
   * location of `target` and applies the details of `target` to the copy. The location of
   * `target` must not exist yet.
   */
  copy(source: Instrument, target: Instrument): Promise<void>;
  /**
   * Moves the directory of `source` to the location of `target` and applies the details of
   * `target` to it. The location of `target` must not exist yet.
   */
  move(source: Instrument, target: Instrument): Promise<void>;
  newInstrumentDefaults(): NewInstrumentDefaults;
}
