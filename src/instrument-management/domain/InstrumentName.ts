import { err, ok, type Result } from '../../shared/domain/Result';
import type { ParseError } from './ParseError';

/** Display name of an instrument, e.g. "Velvet Keys". */
export type InstrumentName = string & { readonly __brand: 'InstrumentName' };

export function parseInstrumentName(value: string): Result<InstrumentName, ParseError> {
  const trimmed = value.trim();
  return trimmed ? ok(trimmed as InstrumentName) : err('empty');
}
