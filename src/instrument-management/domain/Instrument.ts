import { err, ok, type Result } from '../../shared/domain/Result';
import type { CreatorHandle } from './CreatorHandle';
import { childPath, parentDirectory, type DirectoryPath } from './DirectoryPath';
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

/** What the user may change of a saved instrument, with where its folder should end up. */
export interface InstrumentChanges extends InstrumentDetails {
  handle: InstrumentHandle;
  /** The parent directory of the instrument folder. */
  directory: DirectoryPath;
  /** What to do with the folder when only the handle changed: rename it after the handle, or leave it. */
  folder: FolderChoice;
}

export type FolderChoice = 'move' | 'keep';

/** The instrument with the changes applied, and whether its folder has to be moved for that. */
export interface ChangedInstrument {
  instrument: Instrument;
  moved: boolean;
}

export function createInstrument({ directory, name, handle, creator, version }: NewInstrumentProps): Instrument {
  return {
    location: childPath(directory, handle),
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
 * A different parent directory means the user wants the instrument elsewhere; its folder is
 * then named after the handle. A new handle in the same directory moves the folder only if
 * the user chose so.
 */
export function locationAfter(
  instrument: Instrument,
  { directory, handle, folder }: Pick<InstrumentChanges, 'directory' | 'handle' | 'folder'>,
): string {
  const parent = parentDirectory(instrument.location);
  if (directory !== parent) return childPath(directory, handle);
  if (handle !== instrument.handle && folder === 'move') return childPath(directory, handle);
  return instrument.location;
}
