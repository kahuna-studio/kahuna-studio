import type { ParseError } from '../domain/ParseError';
import type { SessionError } from '../application/InstrumentSession';

/* User-facing texts for domain and application errors. One place, so wording stays consistent. */

export type InstrumentField = 'parentDirectory' | 'name' | 'creator' | 'handle' | 'version';

const HANDLE_FORMAT = 'Lowercase letters, numbers and single hyphens.';

export const FIELD_MESSAGES: Record<InstrumentField, Record<ParseError, string>> = {
  parentDirectory: { 'empty': 'Parent directory is required.', 'invalid-format': 'Parent directory is not a valid path.' },
  name: { 'empty': 'Instrument name is required.', 'invalid-format': 'Instrument name is not valid.' },
  creator: { 'empty': 'Creator handle is required.', 'invalid-format': HANDLE_FORMAT },
  handle: { 'empty': 'Instrument handle is required.', 'invalid-format': HANDLE_FORMAT },
  version: { 'empty': 'Version is required.', 'invalid-format': 'Version must be SemVer, e.g. 0.1.0' },
};

export const SESSION_MESSAGES: Record<SessionError, string> = {
  'nothing-loaded': 'No instrument is loaded.',
  'unsaved-changes': 'There are unsaved changes.',
  'already-exists': 'There is already a directory with that handle in this parent directory.',
  'read-only': 'This instrument is read-only. Use “Save as…” to edit a copy.',
};
