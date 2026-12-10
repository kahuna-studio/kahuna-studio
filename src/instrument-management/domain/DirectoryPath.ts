import { err, ok, type Result } from '../../shared/domain/Result';
import type { ParseError } from './ParseError';

/** A directory on disk, without trailing slash. */
export type DirectoryPath = string & { readonly __brand: 'DirectoryPath' };

export function parseDirectoryPath(value: string): Result<DirectoryPath, ParseError> {
  const normalized = value.trim().replace(/\/+$/, '');
  return normalized ? ok(normalized as DirectoryPath) : err('empty');
}

export function childPath(directory: DirectoryPath, name: string): string {
  return `${directory}/${name}`;
}

/** The directory containing `path`: "/a/b/c" → "/a/b". */
export function parentDirectory(path: string): string {
  return path.replace(/\/+$/, '').replace(/\/[^/]*$/, '') || '/';
}
