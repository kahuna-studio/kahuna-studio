import type { Instrument } from '../domain/Instrument';

/** A reference to an instrument on disk, e.g. in the "recent" list. */
export interface InstrumentEntry {
  name: string;
  path: string;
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
