import { describe, expect, it } from 'vitest';
import type { Instrument } from '../../../domain/Instrument';
import {
  asksForActionOnDirectoryChange,
  changeDetail,
  chooseActionOnDirectoryChange,
  detailsForm,
  isModified,
  savedLocation,
  submitDetails,
} from './DetailsForm';

const instrument = {
  location: '/home/a/sub-bass', name: 'Sub Bass', handle: 'sub-bass', creator: 'a',
  version: '0.1.0', access: 'editable',
} as unknown as Instrument;

describe('DetailsForm', () => {
  it('starts with the saved values, the parent directory included', () => {
    expect(detailsForm(instrument).values).toEqual({
      parentDirectory: '/home/a', name: 'Sub Bass', creator: 'a', handle: 'sub-bass', version: '0.1.0',
    });
  });

  it('is modified only by real changes', () => {
    const form = detailsForm(instrument);
    expect(isModified(form, instrument)).toBe(false);
    expect(isModified(changeDetail(form, 'name', ' Sub Bass '), instrument)).toBe(false);
    expect(isModified(changeDetail(form, 'version', '0.2.0'), instrument)).toBe(true);
    expect(isModified(changeDetail(form, 'handle', 'deep-bass'), instrument)).toBe(true);
    expect(isModified(changeDetail(form, 'parentDirectory', '/home/b'), instrument)).toBe(true);
  });

  it('validates with the domain rules', () => {
    const result = submitDetails(changeDetail(changeDetail(detailsForm(instrument), 'name', ''), 'handle', 'Bad Handle'));
    expect(result.valid).toBe(false);
    if (!result.valid) expect(Object.keys(result.form.errors).sort()).toEqual(['handle', 'name']);
  });

  it('produces domain changes when valid', () => {
    expect(submitDetails(changeDetail(detailsForm(instrument), 'version', '1.0.0'))).toEqual({
      valid: true,
      changes: {
        parentDirectory: '/home/a', name: 'Sub Bass', creator: 'a', handle: 'sub-bass', version: '1.0.0', actionOnDirectoryChange: 'move',
      },
    });
  });

  describe('the directory of the instrument', () => {
    const withHandle = changeDetail(detailsForm(instrument), 'handle', 'deep-bass');

    it('is asked for when only the handle changed', () => {
      expect(asksForActionOnDirectoryChange(detailsForm(instrument), instrument)).toBe(false);
      expect(asksForActionOnDirectoryChange(withHandle, instrument)).toBe(true);
      expect(asksForActionOnDirectoryChange(changeDetail(withHandle, 'handle', 'Bad Handle'), instrument)).toBe(false);
    });

    it('is not asked for when the parent directory changed, too', () => {
      expect(asksForActionOnDirectoryChange(changeDetail(withHandle, 'parentDirectory', '/home/b'), instrument)).toBe(false);
    });

    it('shows where it ends up for each choice', () => {
      expect(savedLocation(chooseActionOnDirectoryChange(withHandle, 'move'), instrument)).toBe('/home/a/deep-bass');
      expect(savedLocation(chooseActionOnDirectoryChange(withHandle, 'keep'), instrument)).toBe('/home/a/sub-bass');
      expect(savedLocation(changeDetail(withHandle, 'parentDirectory', '/home/b'), instrument)).toBe('/home/b/deep-bass');
      expect(savedLocation(changeDetail(withHandle, 'handle', ''), instrument)).toBeNull();
    });
  });
});
