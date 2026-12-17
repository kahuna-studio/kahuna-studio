import { err, ok, type Result } from '../../shared/domain/Result';
import type { ParseError } from './ParseError';

/** A directory on disk, without trailing separator (except for a drive root such as `C:\`). */
export type DirectoryPath = string & { readonly __brand: 'DirectoryPath' };

export function parseDirectoryPath(value: string): Result<DirectoryPath, ParseError> {
  const normalized = getWithoutTrailingSeparators(value.trim());
  return normalized ? ok(normalized as DirectoryPath) : err('empty');
}

/** `name` inside `directory`, written with the separator that `directory` uses. */
export function getChildPath(directory: DirectoryPath, name: string): string {
  return endsWithSeparator(directory) ? `${directory}${name}` : `${directory}${getSeparatorOf(directory)}${name}`;
}

/** The directory containing `path`: "/a/b/c" → "/a/b", "C:\a\b" → "C:\a", "C:\a" → "C:\". */
export function getParentDirectory(path: string): string {
  const separator = getSeparatorOf(path);
  const trimmed = getWithoutTrailingSeparators(path);
  const parent = trimmed.replace(/[/\\][^/\\]*$/, '');
  if (parent === trimmed) return isDriveRoot(trimmed) ? `${trimmed.slice(0, 2)}${separator}` : separator;
  return isDriveRoot(parent) ? `${parent}${separator}` : parent || separator;
}

/** The separator a path is written with: a backslash if it contains one, otherwise a slash. */
export function getSeparatorOf(path: string): '/' | '\\' {
  return path.includes('\\') ? '\\' : '/';
}

/** The names between the separators of a path, in order. */
export function getSegmentsOf(path: string): string[] {
  return path.split(/[/\\]/).filter(Boolean);
}

function getWithoutTrailingSeparators(path: string): string {
  const trimmed = path.replace(/[/\\]+$/, '');
  return isDriveRoot(trimmed) ? `${trimmed}${getSeparatorOf(path)}` : trimmed;
}

function endsWithSeparator(path: string): boolean {
  return /[/\\]$/.test(path);
}

function isDriveRoot(path: string): boolean {
  return /^[A-Za-z]:$/.test(path);
}
