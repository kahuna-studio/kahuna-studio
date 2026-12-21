import type { Result } from '../../../../shared/domain/Result';
import type { ParseError } from '../../../domain/ParseError';
import { getChildPath, parseDirectoryPath } from '../../../domain/DirectoryPath';
import { parseInstrumentName } from '../../../domain/InstrumentName';
import { parseInstrumentHandle } from '../../../domain/InstrumentHandle';
import { parseCreatorHandle } from '../../../domain/CreatorHandle';
import { parseVersion } from '../../../domain/Version';
import { fieldMessage, type InstrumentField } from '../messages';

/* Validation shared by the instrument forms: the domain parsers per field, and the messages
   and hints that go with their results. Pure functions. */

export type FieldValues = Readonly<Record<InstrumentField, string>>;
export type FieldErrors = Readonly<Partial<Record<InstrumentField, string>>>;

const FIELDS: readonly InstrumentField[] = ['parentDirectory', 'name', 'creator', 'handle', 'version'];

/** Parses every field; the results tell which ones are valid. */
export function parseFields(values: FieldValues) {
  return {
    parentDirectory: parseDirectoryPath(values.parentDirectory),
    name: parseInstrumentName(values.name),
    creator: parseCreatorHandle(values.creator),
    handle: parseInstrumentHandle(values.handle),
    version: parseVersion(values.version),
  };
}

/** The messages of all invalid fields. */
export function fieldErrors(values: FieldValues): FieldErrors {
  const parsed: Record<InstrumentField, Result<unknown, ParseError>> = parseFields(values);
  const errors: Partial<Record<InstrumentField, string>> = {};
  for (const field of FIELDS) {
    const result = parsed[field];
    if (!result.ok) errors[field] = fieldMessage(field, result.error, values[field]);
  }
  return errors;
}

/** `errors` with the message of `field` set if its value is invalid, removed if it is valid. */
export function validateField(values: FieldValues, errors: FieldErrors, field: InstrumentField): FieldErrors {
  const updated: Partial<Record<InstrumentField, string>> = { ...errors };
  const message = fieldErrors(values)[field];
  if (message) updated[field] = message;
  else delete updated[field];
  return updated;
}

/** What to show where the path of the instrument directory would be, while there is none. */
export function targetPathHint(values: FieldValues): string {
  if (!parseDirectoryPath(values.parentDirectory).ok) return 'Choose a valid parent directory to see the path of the instrument directory.';
  if (!values.handle.trim()) return 'Enter a name to see the path of the instrument directory.';
  return 'The instrument handle is not valid yet, so there is no path of the instrument directory.';
}

/** Where the instrument directory will be created, or null while parent directory or handle are invalid. */
export function targetPathOf(values: FieldValues): string | null {
  const parentDirectory = parseDirectoryPath(values.parentDirectory);
  const handle = parseInstrumentHandle(values.handle);
  return parentDirectory.ok && handle.ok ? getChildPath(parentDirectory.value, handle.value) : null;
}
