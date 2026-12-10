import type { Result } from '../../shared/domain/Result';
import type { ParseError } from '../domain/ParseError';
import type { InstrumentAccess, NewInstrumentProps } from '../domain/Instrument';
import type { NewInstrumentDefaults } from '../application/InstrumentRepository';
import type { SessionError } from '../application/InstrumentSession';
import { childPath, parentDirectory, parseDirectoryPath } from '../domain/DirectoryPath';
import { parseInstrumentName } from '../domain/InstrumentName';
import { parseInstrumentHandle, suggestInstrumentHandle } from '../domain/InstrumentHandle';
import { parseCreatorHandle } from '../domain/CreatorHandle';
import { INITIAL_VERSION, parseVersion } from '../domain/Version';
import { FIELD_MESSAGES, SESSION_MESSAGES, type InstrumentField } from './messages';

/* Presentation model of the form that places an instrument in a new folder: used for
   "new instrument" and "save as". Raw strings, per-field messages and the rule that the
   handle follows the name. Valid values are defined by the domain value objects. */

export type FormField = InstrumentField;

export interface NewInstrumentForm {
  values: Readonly<Record<FormField, string>>;
  errors: Readonly<Partial<Record<FormField, string>>>;
  /** True until the user edits the handle; clearing the handle resets it. */
  handleFollowsName: boolean;
}

export type SubmitResult =
  | { valid: true; props: NewInstrumentProps }
  | { valid: false; form: NewInstrumentForm };

/** Rarely changed fields, shown under "More options". */
export const ADVANCED_FIELDS: readonly FormField[] = ['creator', 'handle', 'version'];

export function initialForm(defaults: NewInstrumentDefaults): NewInstrumentForm {
  return formFor('', defaults.directory, defaults.creator, INITIAL_VERSION);
}

/** What "save as" starts from: the loaded instrument, including unsaved edits of its details. */
export interface SaveAsSource {
  name: string;
  creator: string;
  version: string;
  location: string;
  access: InstrumentAccess;
}

/**
 * Pre-filled for saving a copy. Copies of read-only instruments (examples) keep their name and
 * go to the user's default location; editable ones become "… copy" next to the original.
 */
export function saveAsForm(instrument: SaveAsSource, defaults: NewInstrumentDefaults): NewInstrumentForm {
  return instrument.access === 'read-only'
    ? formFor(instrument.name, defaults.directory, defaults.creator, instrument.version)
    : formFor(`${instrument.name} copy`, parentDirectory(instrument.location), instrument.creator, instrument.version);
}

export function changeField(form: NewInstrumentForm, field: FormField, value: string): NewInstrumentForm {
  const handleFollowsName = field === 'handle' ? value === '' : form.handleFollowsName;
  const values = { ...form.values, [field]: value };
  if (field === 'name' && handleFollowsName) values.handle = suggestInstrumentHandle(value);

  const errors = { ...form.errors };
  delete errors[field];
  if (field === 'name' && handleFollowsName) delete errors.handle;
  if (field === 'directory') delete errors.handle;

  return { values, errors, handleFollowsName };
}

export function submitForm(form: NewInstrumentForm): SubmitResult {
  const { values } = form;
  const parsed = {
    directory: parseDirectoryPath(values.directory),
    name: parseInstrumentName(values.name),
    creator: parseCreatorHandle(values.creator),
    handle: parseInstrumentHandle(values.handle),
    version: parseVersion(values.version),
  };
  const { directory, name, creator, handle, version } = parsed;

  if (directory.ok && name.ok && creator.ok && handle.ok && version.ok) {
    return {
      valid: true,
      props: { directory: directory.value, name: name.value, creator: creator.value, handle: handle.value, version: version.value },
    };
  }
  return { valid: false, form: { ...form, errors: errorMessages(parsed) } };
}

/** Attaches an error from the session to the field it concerns; null if it concerns no field. */
export function withSessionError(form: NewInstrumentForm, error: SessionError): NewInstrumentForm | null {
  if (error !== 'already-exists') return null;
  return { ...form, errors: { ...form.errors, handle: SESSION_MESSAGES[error] } };
}

export function hasAdvancedErrors(form: NewInstrumentForm): boolean {
  return ADVANCED_FIELDS.some((field) => form.errors[field]);
}

/** Where the instrument folder will be created, or null while location or handle are invalid. */
export function targetPath(form: NewInstrumentForm): string | null {
  const directory = parseDirectoryPath(form.values.directory);
  const handle = parseInstrumentHandle(form.values.handle);
  return directory.ok && handle.ok ? childPath(directory.value, handle.value) : null;
}

function formFor(name: string, directory: string, creator: string, version: string): NewInstrumentForm {
  return {
    values: { directory, name, creator, handle: suggestInstrumentHandle(name), version },
    errors: {},
    handleFollowsName: true,
  };
}

function errorMessages(parsed: Record<FormField, Result<unknown, ParseError>>): Partial<Record<FormField, string>> {
  const errors: Partial<Record<FormField, string>> = {};
  for (const field of Object.keys(parsed) as FormField[]) {
    const result = parsed[field];
    if (!result.ok) errors[field] = FIELD_MESSAGES[field][result.error];
  }
  return errors;
}
