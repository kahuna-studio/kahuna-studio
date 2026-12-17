import { locationAfter, type FolderChoice, type Instrument, type InstrumentChanges } from '../domain/Instrument';
import { parentDirectory, parseDirectoryPath } from '../domain/DirectoryPath';
import { parseInstrumentName } from '../domain/InstrumentName';
import { parseInstrumentHandle } from '../domain/InstrumentHandle';
import { parseCreatorHandle } from '../domain/CreatorHandle';
import { parseVersion } from '../domain/Version';
import { FIELD_MESSAGES } from './messages';
import type { FormField } from './NewInstrumentForm';

/* Presentation model of the loaded instrument's editable fields: raw strings, their messages,
   whether they differ from what is saved, and where the folder ends up. Pure functions. */

export interface DetailsForm {
  values: Readonly<Record<FormField, string>>;
  errors: Readonly<Partial<Record<FormField, string>>>;
  /** Only asked when just the handle changed. */
  folder: FolderChoice;
}

export type DetailsSubmitResult =
  | { valid: true; changes: InstrumentChanges }
  | { valid: false; form: DetailsForm };

export function detailsForm(instrument: Instrument): DetailsForm {
  return { values: savedValues(instrument), errors: {}, folder: 'move' };
}

export function changeDetail(form: DetailsForm, field: FormField, value: string): DetailsForm {
  const errors = { ...form.errors };
  delete errors[field];
  return { ...form, values: { ...form.values, [field]: value }, errors };
}

export function chooseFolder(form: DetailsForm, folder: FolderChoice): DetailsForm {
  return { ...form, folder };
}

/** Whitespace-only differences do not count, since saving trims them away. */
export function isModified(form: DetailsForm, instrument: Instrument): boolean {
  const saved = savedValues(instrument);
  return (Object.keys(saved) as FormField[]).some((field) => form.values[field].trim() !== saved[field]);
}

/**
 * True if the handle changed and the parent directory did not: then the user decides whether
 * the folder follows the handle. A changed parent directory already says "move".
 */
export function asksForFolder(form: DetailsForm, instrument: Instrument): boolean {
  const handle = form.values.handle.trim();
  const directory = parseDirectoryPath(form.values.directory);
  return handle !== instrument.handle && parseInstrumentHandle(handle).ok && directory.ok
    && directory.value === parentDirectory(instrument.location);
}

/** The folder of the instrument after saving, or null while parent directory or handle are invalid. */
export function savedLocation(form: DetailsForm, instrument: Instrument): string | null {
  const directory = parseDirectoryPath(form.values.directory);
  const handle = parseInstrumentHandle(form.values.handle);
  if (!directory.ok || !handle.ok) return null;
  return locationAfter(instrument, { directory: directory.value, handle: handle.value, folder: form.folder });
}

export function submitDetails(form: DetailsForm): DetailsSubmitResult {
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
      changes: {
        directory: directory.value,
        name: name.value,
        creator: creator.value,
        handle: handle.value,
        version: version.value,
        folder: form.folder,
      },
    };
  }

  const errors: Partial<Record<FormField, string>> = {};
  for (const field of Object.keys(parsed) as FormField[]) {
    const result = parsed[field];
    if (!result.ok) errors[field] = FIELD_MESSAGES[field][result.error];
  }
  return { valid: false, form: { ...form, errors } };
}

function savedValues(instrument: Instrument): Record<FormField, string> {
  return {
    directory: parentDirectory(instrument.location),
    name: instrument.name,
    creator: instrument.creator,
    handle: instrument.handle,
    version: instrument.version,
  };
}
