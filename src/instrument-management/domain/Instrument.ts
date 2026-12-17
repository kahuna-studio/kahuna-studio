import { err, ok, type Result } from '../../shared/domain/Result';
import type { CreatorHandle } from './CreatorHandle';
import { getChildPath, getParentDirectory, type DirectoryPath } from './DirectoryPath';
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
  readonly access: InstrumentAccess;
}

/** What can be changed in place. Handle and location define the directory; changing them is "save as". */
export interface InstrumentDetails {
  name: InstrumentName;
  creator: CreatorHandle;
  version: Version;
}

export interface NewInstrumentProps extends InstrumentDetails {
  /** Parent directory; the instrument gets its own directory named after its handle. */
  parentDirectory: DirectoryPath;
  handle: InstrumentHandle;
}

export type InstrumentError = 'read-only';

/** What the user may change of a saved instrument, with where its directory should end up. */
export interface InstrumentChanges extends InstrumentDetails {
  handle: InstrumentHandle;
  /** The parent directory of the instrument directory. */
  parentDirectory: DirectoryPath;
  /** What to do with the directory when only the handle changed: rename it after the handle, or leave it. */
  actionOnDirectoryChange: DirectoryChangeAction;
}

export type DirectoryChangeAction = 'move' | 'keep';

/** The instrument with the changes applied, and whether its directory has to be moved for that. */
export interface ChangedInstrument {
  instrument: Instrument;
  moved: boolean;
}

export function createInstrument({ parentDirectory, name, handle, creator, version }: NewInstrumentProps): Instrument {
  return {
    location: getChildPath(parentDirectory, handle),
    name,
    handle,
    creator,
    version,
    access: 'editable',
  };
}

/** A copy at a new location. Always editable, also when the source is read-only. */
export function copyInstrument(props: NewInstrumentProps): Instrument {
  return createInstrument(props);
}

export function changeInstrument(instrument: Instrument, changes: InstrumentChanges): Result<ChangedInstrument, InstrumentError> {
  if (instrument.access === 'read-only') return err('read-only');

  const { name, creator, version, handle } = changes;
  const location = locationAfter(instrument, changes);
  return ok({
    instrument: { ...instrument, name, creator, version, handle, location },
    moved: location !== instrument.location,
  });
}

/**
 * A different parent directory means the user wants the instrument elsewhere; its directory is
 * then named after the handle. A new handle in the same directory moves the directory only if
 * the user chose so.
 */
export function locationAfter(
  instrument: Instrument,
  { parentDirectory, handle, actionOnDirectoryChange }: Pick<InstrumentChanges, 'parentDirectory' | 'handle' | 'actionOnDirectoryChange'>,
): string {
  const parent = getParentDirectory(instrument.location);
  if (parentDirectory !== parent) return getChildPath(parentDirectory, handle);
  if (handle !== instrument.handle && actionOnDirectoryChange === 'move') return getChildPath(parentDirectory, handle);
  return instrument.location;
}
