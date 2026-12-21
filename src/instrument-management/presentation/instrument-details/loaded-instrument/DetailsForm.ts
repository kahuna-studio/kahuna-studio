import { locationAfter, type DirectoryChangeAction, type Instrument, type InstrumentChanges } from '../../../domain/Instrument';
import { getParentDirectory, parseDirectoryPath } from '../../../domain/DirectoryPath';
import { parseInstrumentHandle } from '../../../domain/InstrumentHandle';
import { fieldErrors, parseFields, validateField } from '../../shared/instrument-form/fieldValidation';
import type { FormField } from '../../shared/instrument-form/NewInstrumentForm';

/* Presentation model of the loaded instrument's editable fields: raw strings, their messages,
   whether they differ from what is saved, and where the directory ends up. Pure functions. */

export interface DetailsForm {
  values: Readonly<Record<FormField, string>>;
  errors: Readonly<Partial<Record<FormField, string>>>;
  /** Only asked when just the handle changed. */
  actionOnDirectoryChange: DirectoryChangeAction;
}

export type DetailsSubmitResult =
  | { valid: true; changes: InstrumentChanges }
  | { valid: false; form: DetailsForm };

export function detailsForm(instrument: Instrument): DetailsForm {
  return { values: savedValues(instrument), errors: {}, actionOnDirectoryChange: 'move' };
}

export function changeDetail(form: DetailsForm, field: FormField, value: string): DetailsForm {
  const errors = { ...form.errors };
  delete errors[field];
  return { ...form, values: { ...form.values, [field]: value }, errors };
}

/** Shows the error of a field the user has left, if its value is invalid. */
export function leaveDetail(form: DetailsForm, field: FormField): DetailsForm {
  return { ...form, errors: validateField(form.values, form.errors, field) };
}

export function chooseActionOnDirectoryChange(form: DetailsForm, actionOnDirectoryChange: DirectoryChangeAction): DetailsForm {
  return { ...form, actionOnDirectoryChange: actionOnDirectoryChange };
}

/** Whitespace-only differences do not count, since saving trims them away. */
export function isModified(form: DetailsForm, instrument: Instrument): boolean {
  const saved = savedValues(instrument);
  return (Object.keys(saved) as FormField[]).some((field) => form.values[field].trim() !== saved[field]);
}

/**
 * True if the handle changed and the parent directory did not: then the user decides whether
 * the directory follows the handle. A changed parent directory already says "move".
 */
export function asksForActionOnDirectoryChange(form: DetailsForm, instrument: Instrument): boolean {
  const handle = form.values.handle.trim();
  const parentDirectory = parseDirectoryPath(form.values.parentDirectory);
  return handle !== instrument.handle && parseInstrumentHandle(handle).ok && parentDirectory.ok
    && parentDirectory.value === getParentDirectory(instrument.location);
}

/** The directory of the instrument after saving, or null while parent directory or handle are invalid. */
export function savedLocation(form: DetailsForm, instrument: Instrument): string | null {
  const parentDirectory = parseDirectoryPath(form.values.parentDirectory);
  const handle = parseInstrumentHandle(form.values.handle);
  if (!parentDirectory.ok || !handle.ok) return null;
  return locationAfter(instrument, { parentDirectory: parentDirectory.value, handle: handle.value, actionOnDirectoryChange: form.actionOnDirectoryChange });
}

export function submitDetails(form: DetailsForm): DetailsSubmitResult {
  const { parentDirectory, name, creator, handle, version } = parseFields(form.values);

  if (parentDirectory.ok && name.ok && creator.ok && handle.ok && version.ok) {
    return {
      valid: true,
      changes: {
        parentDirectory: parentDirectory.value,
        name: name.value,
        creator: creator.value,
        handle: handle.value,
        version: version.value,
        actionOnDirectoryChange: form.actionOnDirectoryChange,
      },
    };
  }

  return { valid: false, form: { ...form, errors: fieldErrors(form.values) } };
}

function savedValues(instrument: Instrument): Record<FormField, string> {
  return {
    parentDirectory: getParentDirectory(instrument.location),
    name: instrument.name,
    creator: instrument.creator,
    handle: instrument.handle,
    version: instrument.version,
  };
}
