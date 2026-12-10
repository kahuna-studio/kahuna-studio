import { err, ok, type Result } from '../../shared/domain/Result';
import type { ParseError } from './ParseError';

/** A semantic version, e.g. "0.1.0" or "1.2.0-beta.1". */
export type Version = string & { readonly __brand: 'Version' };

export const INITIAL_VERSION = '0.1.0' as Version;

const SEMVER_PATTERN = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(-[0-9A-Za-z.-]+)?$/;

export function parseVersion(value: string): Result<Version, ParseError> {
  const trimmed = value.trim();
  if (!trimmed) return err('empty');
  return SEMVER_PATTERN.test(trimmed) ? ok(trimmed as Version) : err('invalid-format');
}
