import { describe, expect, it } from 'vitest';
import type { Instrument } from '../../../domain/Instrument';
import { changeField, initialForm, isEdited, leaveField, saveAsForm, submitForm, targetPath, withSessionError, type NewInstrumentForm } from './NewInstrumentForm';

const DEFAULTS = { parentDirectory: '/home/a', creator: 'a' };

function fill(form: NewInstrumentForm, changes: Array<[Parameters<typeof changeField>[1], string]>) {
  return changes.reduce((current, [field, value]) => changeField(current, field, value), form);
}

describe('NewInstrumentForm', () => {
  it('is edited once a value differs from the initial form', () => {
    const initial = initialForm(DEFAULTS);
    expect(isEdited(initial, initial)).toBe(false);
    expect(isEdited(fill(initial, [['name', 'Fat Bass']]), initial)).toBe(true);
  });

  it('is not edited after a value is changed back', () => {
    const initial = initialForm(DEFAULTS);
    expect(isEdited(fill(initial, [['name', 'Fat Bass'], ['name', '']]), initial)).toBe(false);
  });

  it('is not edited by leaving an invalid field', () => {
    const initial = initialForm(DEFAULTS);
    expect(isEdited(leaveField(initial, 'name'), initial)).toBe(false);
  });

  it('derives the handle from the name until the handle is edited', () => {
    let form = fill(initialForm(DEFAULTS), [['name', 'Fat Bass']]);
    expect(form.values.handle).toBe('fat-bass');

    form = fill(form, [['handle', 'custom'], ['name', 'Other']]);
    expect(form.values.handle).toBe('custom');

    form = fill(form, [['handle', ''], ['name', 'Again']]);
    expect(form.values.handle).toBe('again');
  });

  it('reports every invalid field', () => {
    const result = submitForm(fill(initialForm(DEFAULTS), [['creator', 'Bad Creator'], ['version', 'x']]));
    expect(result.valid).toBe(false);
    if (result.valid) return;
    expect(Object.keys(result.form.errors).sort()).toEqual(['creator', 'handle', 'name', 'version']);
  });

  it('clears the error of an edited field', () => {
    const result = submitForm(initialForm(DEFAULTS));
    if (result.valid) throw new Error('expected invalid');
    expect(changeField(result.form, 'name', 'X').errors.name).toBeUndefined();
  });

  it('flags a field with an invalid value when the user leaves it', () => {
    const form = fill(initialForm(DEFAULTS), [['version', 'x']]);
    expect(leaveField(form, 'version').errors.version).toBeDefined();
    expect(leaveField(form, 'creator').errors.creator).toBeUndefined();
    expect(leaveField(initialForm(DEFAULTS), 'name').errors.name).toBe('Instrument name is required.');
  });

  it('produces domain values when valid', () => {
    const result = submitForm(fill(initialForm(DEFAULTS), [['name', ' Fat Bass ']]));
    expect(result).toEqual({
      valid: true,
      props: { parentDirectory: '/home/a', name: 'Fat Bass', creator: 'a', handle: 'fat-bass', version: '0.1.0' },
    });
  });

  it('previews the target directory once location and handle are valid', () => {
    expect(targetPath(initialForm(DEFAULTS))).toBeNull();
    expect(targetPath(fill(initialForm(DEFAULTS), [['name', 'Fat Bass']]))).toBe('/home/a/fat-bass');
  });
});

describe('saveAsForm', () => {
  const instrument = {
    location: '/home/a/sub-bass', name: 'Sub Bass', handle: 'sub-bass', creator: 'kahuna-studio',
    version: '0.3.0', access: 'editable',
  } as unknown as Instrument;

  it('suggests a copy next to an editable original', () => {
    expect(saveAsForm(instrument, DEFAULTS).values).toEqual({
      parentDirectory: '/home/a', name: 'Sub Bass copy', creator: 'kahuna-studio', handle: 'sub-bass-copy', version: '0.3.0',
    });
  });

  it('moves copies of read-only instruments to the default location', () => {
    expect(saveAsForm({ ...instrument, access: 'read-only' }, DEFAULTS).values).toMatchObject({
      parentDirectory: '/home/a', name: 'Sub Bass', creator: 'a', handle: 'sub-bass',
    });
  });

  it('shows an existing directory as a handle error', () => {
    expect(withSessionError(initialForm(DEFAULTS), 'already-exists')?.errors.handle).toMatch(/already a directory/);
    expect(withSessionError(initialForm(DEFAULTS), 'nothing-loaded')).toBeNull();
  });
});
