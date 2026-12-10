import { describe, expect, it } from 'vitest';
import type { Instrument } from '../domain/Instrument';
import { changeDetail, detailsForm, isModified, submitDetails } from './DetailsForm';

const instrument = {
  location: '/home/a/sub-bass', name: 'Sub Bass', handle: 'sub-bass', creator: 'a',
  version: '0.1.0', libraries: [], access: 'editable',
} as unknown as Instrument;

describe('DetailsForm', () => {
  it('is modified only by real changes', () => {
    const form = detailsForm(instrument);
    expect(isModified(form, instrument)).toBe(false);
    expect(isModified(changeDetail(form, 'name', ' Sub Bass '), instrument)).toBe(false);
    expect(isModified(changeDetail(form, 'version', '0.2.0'), instrument)).toBe(true);
  });

  it('validates with the domain rules', () => {
    const result = submitDetails(changeDetail(changeDetail(detailsForm(instrument), 'name', ''), 'version', 'x'));
    expect(result.valid).toBe(false);
    if (!result.valid) expect(Object.keys(result.form.errors).sort()).toEqual(['name', 'version']);
  });

  it('produces domain details when valid', () => {
    expect(submitDetails(changeDetail(detailsForm(instrument), 'version', '1.0.0'))).toEqual({
      valid: true, details: { name: 'Sub Bass', creator: 'a', version: '1.0.0' },
    });
  });
});
