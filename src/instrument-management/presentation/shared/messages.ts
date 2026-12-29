import type { ParseError } from '../../domain/ParseError';
import type { SessionError } from '../../application/InstrumentSession';

/* User-facing texts for domain and application errors. One place, so wording stays consistent. */

export type InstrumentField = 'parentDirectory' | 'name' | 'creator' | 'handle' | 'version';

/** Message of a field whose value failed to parse. Handles get a message that names the actual problem. */
export function fieldMessage(field: InstrumentField, error: ParseError, value: string): string {
  if (error === 'invalid-format' && (field === 'creator' || field === 'handle')) {
    return `${HANDLE_LABELS[field]} ${handleProblem(value.trim())}`;
  }
  return FIELD_MESSAGES[field][error];
}

const HANDLE_FORMAT = 'Use lowercase letters, digits and single hyphens.';

const FIELD_MESSAGES: Record<InstrumentField, Record<ParseError, string>> = {
  parentDirectory: { 'empty': 'Parent directory is required.', 'invalid-format': 'Parent directory is not a valid path.' },
  name: { 'empty': 'Instrument name is required.', 'invalid-format': 'Instrument name is not valid.' },
  creator: { 'empty': 'Creator handle is required.', 'invalid-format': HANDLE_FORMAT },
  handle: { 'empty': 'Instrument handle is required.', 'invalid-format': HANDLE_FORMAT },
  version: { 'empty': 'Version is required.', 'invalid-format': 'Version must follow the scheme 1.2.3 or 1.2.3-alpha (semantic versioning).' },
};

const HANDLE_LABELS = { creator: 'Creator handle', handle: 'Instrument handle' } as const;

/**
 * Says what is wrong with a handle that does not match the rule: lowercase letters and digits,
 * separated by single hyphens, starting with a letter. Names the first problem found.
 */
function handleProblem(value: string): string {
  if (/[\s_]/.test(value)) return 'must not contain spaces or underscores. Use hyphens instead, e.g. velvet-keys.';

  const foreign = [...new Set(value.match(/[^A-Za-z0-9-]/g))];
  if (foreign.length > 0) return `must not contain ${foreign.map((char) => `“${char}”`).join(', ')}. Allowed are letters a–z, digits and hyphens.`;

  if (/[A-Z]/.test(value)) return 'must be lowercase, e.g. velvet-keys.';
  if (!/^[a-z]/.test(value)) return 'must start with a letter.';
  if (value.endsWith('-')) return 'must not end with a hyphen.';
  if (value.includes('--')) return 'must not contain two hyphens in a row.';
  return `is not valid. ${HANDLE_FORMAT}`;
}

/** Shown when the user tries to leave a tile whose form has unsaved changes. */
export const LEAVING_REFUSED_MESSAGES = {
  details: 'The instrument details have unsaved changes. Save or revert them before leaving this tile.',
  saveAs: 'The copy has not been saved. Save it or cancel before leaving this tile.',
  newInstrument: 'The new instrument has not been created. Create it or cancel before leaving this tile.',
} as const;

export const SESSION_MESSAGES: Record<SessionError, string> = {
  'nothing-loaded': 'No instrument is loaded.',
  'unsaved-changes': 'The instrument has unsaved changes. Save or revert them first.',
  cancelled: 'Cancelled.',
  'already-exists': 'There is already a directory with that handle in this parent directory.',
  example: 'The details of an example cannot be changed. Keep a copy first.',
};
