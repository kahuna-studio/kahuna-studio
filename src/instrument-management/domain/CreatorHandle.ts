import type { Result } from '../../shared/domain/Result';
import type { ParseError } from './ParseError';
import { parseHandle } from './handle';

/** Identifies the author of an instrument, e.g. "bastian". */
export type CreatorHandle = string & { readonly __brand: 'CreatorHandle' };

export function parseCreatorHandle(value: string): Result<CreatorHandle, ParseError> {
  return parseHandle<CreatorHandle>(value);
}
