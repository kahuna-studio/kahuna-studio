import type { Result } from '../../shared/domain/Result';
import type { ParseError } from './ParseError';
import { parseHandle, toHandleText } from './handle';

/** Identifies an instrument within its creator's namespace, e.g. "velvet-keys". */
export type InstrumentHandle = string & { readonly __brand: 'InstrumentHandle' };

export function parseInstrumentHandle(value: string): Result<InstrumentHandle, ParseError> {
  return parseHandle<InstrumentHandle>(value);
}

/** Suggests a handle for a display name: "Velvet Keys" → "velvet-keys". Still needs parsing. */
export function suggestInstrumentHandle(name: string): string {
  return toHandleText(name);
}
