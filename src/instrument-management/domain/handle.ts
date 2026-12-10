import { err, ok, type Result } from '../../shared/domain/Result';
import type { ParseError } from './ParseError';

/* Handles identify creators and instruments in paths and package names: lowercase letters
   and digits, separated by single hyphens, starting with a letter. Internal to the domain. */

const HANDLE_PATTERN = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;

export function parseHandle<H extends string>(value: string): Result<H, ParseError> {
  const trimmed = value.trim();
  if (!trimmed) return err('empty');
  return HANDLE_PATTERN.test(trimmed) ? ok(trimmed as H) : err('invalid-format');
}

export function toHandleText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[\s_]+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
}
