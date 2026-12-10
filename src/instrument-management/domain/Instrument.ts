import { err, ok, type Result } from '../../shared/domain/Result';
import type { CreatorHandle } from './CreatorHandle';
import { childPath, type DirectoryPath } from './DirectoryPath';
import type { InstrumentHandle } from './InstrumentHandle';
import type { InstrumentName } from './InstrumentName';
import type { Version } from './Version';

/** Read-only instruments (e.g. examples) can be viewed and copied, but not changed. */
export type InstrumentAccess = 'editable' | 'read-only';

/**
 * An instrument project. Identified by its location on disk.
 * All invariants are guaranteed by the value objects, so creation cannot fail.
 */
export interface Instrument {
  readonly location: string;
  readonly name: InstrumentName;
  readonly handle: InstrumentHandle;
  readonly creator: CreatorHandle;
  readonly version: Version;
  readonly libraries: readonly string[];
  readonly access: InstrumentAccess;
}

/** What can be changed in place. Handle and location define the folder; changing them is "save as". */
export interface InstrumentDetails {
  name: InstrumentName;
  creator: CreatorHandle;
  version: Version;
}

export interface NewInstrumentProps extends InstrumentDetails {
  /** Parent directory; the instrument gets its own folder named after its handle. */
  directory: DirectoryPath;
  handle: InstrumentHandle;
}

export type InstrumentError = 'read-only';

export const STANDARD_LIBRARIES: readonly string[] = ['kahuna-std', 'self (units/)'];

export function createInstrument({ directory, name, handle, creator, version }: NewInstrumentProps): Instrument {
  return {
    location: childPath(directory, handle),
    name,
    handle,
    creator,
    version,
    libraries: STANDARD_LIBRARIES,
    access: 'editable',
  };
}

/** A copy at a new location. Always editable, also when the source is read-only. */
export function copyInstrument(source: Instrument, props: NewInstrumentProps): Instrument {
  return { ...createInstrument(props), libraries: source.libraries };
}

export function changeDetails(instrument: Instrument, details: InstrumentDetails): Result<Instrument, InstrumentError> {
  if (instrument.access === 'read-only') return err('read-only');
  return ok({ ...instrument, ...details });
}
