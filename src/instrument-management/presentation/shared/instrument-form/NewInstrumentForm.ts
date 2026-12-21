import type { InstrumentAccess, NewInstrumentProps } from '../../../domain/Instrument';
import type { NewInstrumentDefaults } from '../../../application/InstrumentRepository';
import type { SessionError } from '../../../application/InstrumentSession';
import { getParentDirectory } from '../../../domain/DirectoryPath';
import { suggestInstrumentHandle } from '../../../domain/InstrumentHandle';
import { INITIAL_VERSION } from '../../../domain/Version';
import { SESSION_MESSAGES, type InstrumentField } from '../messages';
import { fieldErrors, parseFields, targetPathOf, validateField } from './fieldValidation';

/* Presentation model of the form that places an instrument in a new directory: used for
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

export function initialForm(defaults: NewInstrumentDefaults): NewInstrumentForm {
  return formFor('', defaults.parentDirectory, defaults.creator, INITIAL_VERSION);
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
    ? formFor(instrument.name, defaults.parentDirectory, defaults.creator, instrument.version)
    : formFor(`${instrument.name} copy`, getParentDirectory(instrument.location), instrument.creator, instrument.version);
}

/** True if the user has changed any value since the form was created. Errors and focus do not count. */
export function isEdited(form: NewInstrumentForm, initial: NewInstrumentForm): boolean {
  return (Object.keys(form.values) as FormField[]).some((field) => form.values[field] !== initial.values[field]);
}

export function changeField(form: NewInstrumentForm, field: FormField, value: string): NewInstrumentForm {
  const handleFollowsName = field === 'handle' ? value === '' : form.handleFollowsName;
  const values = { ...form.values, [field]: value };
  if (field === 'name' && handleFollowsName) values.handle = suggestInstrumentHandle(value);

  const errors = { ...form.errors };
  delete errors[field];
  if (field === 'name' && handleFollowsName) delete errors.handle;
  if (field === 'parentDirectory') delete errors.handle;

  return { values, errors, handleFollowsName };
}

/** Shows the error of a field the user has left, if its value is invalid. */
export function leaveField(form: NewInstrumentForm, field: FormField): NewInstrumentForm {
  return { ...form, errors: validateField(form.values, form.errors, field) };
}

export function submitForm(form: NewInstrumentForm): SubmitResult {
  const { parentDirectory, name, creator, handle, version } = parseFields(form.values);

  if (parentDirectory.ok && name.ok && creator.ok && handle.ok && version.ok) {
    return {
      valid: true,
      props: { parentDirectory: parentDirectory.value, name: name.value, creator: creator.value, handle: handle.value, version: version.value },
    };
  }
  return { valid: false, form: { ...form, errors: fieldErrors(form.values) } };
}

/** Attaches an error from the session to the field it concerns; null if it concerns no field. */
export function withSessionError(form: NewInstrumentForm, error: SessionError): NewInstrumentForm | null {
  if (error !== 'already-exists') return null;
  return { ...form, errors: { ...form.errors, handle: SESSION_MESSAGES[error] } };
}

/** Where the instrument directory will be created, or null while location or handle are invalid. */
export function targetPath(form: NewInstrumentForm): string | null {
  return targetPathOf(form.values);
}

function formFor(name: string, parentDirectory: string, creator: string, version: string): NewInstrumentForm {
  return {
    values: { parentDirectory, name, creator, handle: suggestInstrumentHandle(name), version },
    errors: {},
    handleFollowsName: true,
  };
}
