import { describe, expect, it } from 'vitest';
import { draftOf, knobOf, positionOf, readDraft, valueAt } from './parameterValues';
import type { ParameterSlot } from '../view/PatchView';

const slot: ParameterSlot = { port: 'adsr_0.release', type: 'number', start: 0.2, portRange: [0, null] };
const draft = draftOf(slot, 'adsr release');

describe('readDraft', () => {
  it('needs both ends of a range', () => {
    expect(draft).toEqual({ name: 'adsr release', low: '0', high: '', start: '0.2' });
    expect(readDraft(slot, draft).problem).toBeDefined();
    expect(readDraft(slot, { ...draft, high: '2,5' }).settings).toEqual({ name: 'adsr release', range: [0, 2.5] });
  });

  it('leaves out the range of the port', () => {
    const ranged: ParameterSlot = { ...slot, portRange: [0, 1] };

    expect(readDraft(ranged, draftOf(ranged, 'level')).settings).toEqual({ name: 'level' });
  });

  it('wants the start value in the range', () => {
    expect(readDraft(slot, { ...draft, high: '1', start: '2' }).problem).toBeDefined();
  });

  it('gives a switch a start value if it has none', () => {
    const toggle: ParameterSlot = { port: 'x.on', type: 'boolean', portRange: [null, null] };

    expect(readDraft(toggle, draftOf(toggle, 'on')).settings).toEqual({ name: 'on', start: false });
  });
});

describe('knob', () => {
  const knob = knobOf({ ...slot, parameter: { id: 'r', name: 'r', port: slot.port, range: [0, 100], skew: 0.5 } })!;

  it('is divided as the skew says', () => {
    expect(valueAt(knob, 0.5)).toBe(25);
    expect(positionOf(knob, 25)).toBe(0.5);
  });

  it('needs a number with a range', () => {
    expect(knobOf(slot)).toBeNull();
  });
});
