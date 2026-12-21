import { describe, expect, it } from 'vitest';
import { fieldErrors, targetPathHint, validateField, type FieldValues } from './fieldValidation';

const VALID: FieldValues = { parentDirectory: '/home/a', name: 'Fat Bass', creator: 'a', handle: 'fat-bass', version: '0.1.0' };

function withHandle(handle: string) {
  return fieldErrors({ ...VALID, handle }).handle;
}

describe('handle messages', () => {
  it.each([
    ['fat bass', 'Instrument handle must not contain spaces or underscores. Use hyphens instead, e.g. velvet-keys.'],
    ['fat_bass', 'Instrument handle must not contain spaces or underscores. Use hyphens instead, e.g. velvet-keys.'],
    ['bäss!', 'Instrument handle must not contain “ä”, “!”. Allowed are letters a–z, digits and hyphens.'],
    ['Fat-Bass', 'Instrument handle must be lowercase, e.g. velvet-keys.'],
    ['1bass', 'Instrument handle must start with a letter.'],
    ['-bass', 'Instrument handle must start with a letter.'],
    ['bass-', 'Instrument handle must not end with a hyphen.'],
    ['fat--bass', 'Instrument handle must not contain two hyphens in a row.'],
  ])('names the problem of "%s"', (handle, message) => {
    expect(withHandle(handle)).toBe(message);
  });

  it('names the creator handle for creator handles', () => {
    expect(fieldErrors({ ...VALID, creator: 'Me' }).creator).toBe('Creator handle must be lowercase, e.g. velvet-keys.');
  });

  it('accepts valid handles and reports an empty one as missing', () => {
    expect(withHandle('fat-bass-2')).toBeUndefined();
    expect(withHandle('  ')).toBe('Instrument handle is required.');
  });
});

describe('version message', () => {
  it('explains the scheme without jargon', () => {
    expect(fieldErrors({ ...VALID, version: 'x' }).version).toBe('Version must follow the scheme 1.2.3 or 1.2.3-alpha (semantic versioning).');
  });
});

describe('validateField', () => {
  it('flags an invalid field and leaves the other errors alone', () => {
    const errors = validateField({ ...VALID, version: 'x' }, { name: 'Instrument name is required.' }, 'version');
    expect(Object.keys(errors).sort()).toEqual(['name', 'version']);
  });

  it('removes the error of a field that became valid', () => {
    expect(validateField(VALID, { version: 'old' }, 'version')).toEqual({});
  });
});

describe('targetPathHint', () => {
  it('says what is missing for the path', () => {
    expect(targetPathHint({ ...VALID, handle: '' })).toBe('Enter a name to see the path of the instrument directory.');
    expect(targetPathHint({ ...VALID, handle: 'Bad Handle' })).toBe('The instrument handle is not valid yet, so there is no path of the instrument directory.');
    expect(targetPathHint({ ...VALID, parentDirectory: '' })).toBe('Choose a valid parent directory to see the path of the instrument directory.');
  });
});
