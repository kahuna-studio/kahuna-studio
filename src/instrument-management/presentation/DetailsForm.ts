import type { Instrument, InstrumentDetails } from '../domain/Instrument';
import { parseInstrumentName } from '../domain/InstrumentName';
import { parseCreatorHandle } from '../domain/CreatorHandle';
import { parseVersion } from '../domain/Version';
import { FIELD_MESSAGES } from './messages';

/* Presentation model of the details of the loaded instrument: the editable fields as raw
   strings, their messages, and whether they differ from what is saved. Pure functions. */

export type DetailField = 'name' | 'creator' | 'version';

export interface DetailsForm {
  values: Readonly<Record<DetailField, string>>;
  errors: Readonly<Partial<Record<DetailField, string>>>;
}

export type DetailsSubmitResult =
  | { valid: true; details: InstrumentDetails }
  | { valid: false; form: DetailsForm };

export function detailsForm(instrument: Instrument): DetailsForm {
  return {
    values: { name: instrument.name, creator: instrument.creator, version: instrument.version },
    errors: {},
  };
}

export function changeDetail(form: DetailsForm, field: DetailField, value: string): DetailsForm {
  const errors = { ...form.errors };
  delete errors[field];
  return { values: { ...form.values, [field]: value }, errors };
}

/** Whitespace-only differences do not count, since saving trims them away. */
export function isModified(form: DetailsForm, instrument: Instrument): boolean {
  const saved = detailsForm(instrument).values;
  return (Object.keys(saved) as DetailField[]).some((field) => form.values[field].trim() !== saved[field]);
}

export function submitDetails(form: DetailsForm): DetailsSubmitResult {
  const name = parseInstrumentName(form.values.name);
  const creator = parseCreatorHandle(form.values.creator);
  const version = parseVersion(form.values.version);

  if (name.ok && creator.ok && version.ok) {
    return { valid: true, details: { name: name.value, creator: creator.value, version: version.value } };
  }

  const errors: Partial<Record<DetailField, string>> = {};
  if (!name.ok) errors.name = FIELD_MESSAGES.name[name.error];
  if (!creator.ok) errors.creator = FIELD_MESSAGES.creator[creator.error];
  if (!version.ok) errors.version = FIELD_MESSAGES.version[version.error];
  return { valid: false, form: { ...form, errors } };
}
