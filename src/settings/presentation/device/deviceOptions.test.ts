import { describe, expect, it } from 'vitest';
import { NO_DEVICES, type DeviceLists } from '../../domain/Device';
import { DEVICE_CHOICES, deviceOptions, unavailableMessage } from './deviceOptions';

const audioOutput = DEVICE_CHOICES[0];
const midiInput = DEVICE_CHOICES[2];
const lists: DeviceLists = { ...NO_DEVICES, audioOutput: ['Speakers', 'Headphones'], midiInput: ['Keyboard'] };

describe('deviceOptions', () => {
  it('offers the default first, then the available devices', () => {
    expect(deviceOptions(audioOutput, lists, null)).toEqual([
      { value: null, label: 'System default' },
      { value: 'Speakers', label: 'Speakers' },
      { value: 'Headphones', label: 'Headphones' },
    ]);
  });

  it('names the default of MIDI kinds "None"', () => {
    expect(deviceOptions(midiInput, lists, null)[0]).toEqual({ value: null, label: 'None' });
  });

  it('keeps a selected device that is not connected, marked as not available', () => {
    expect(deviceOptions(audioOutput, lists, 'USB Interface')[1]).toEqual({
      value: 'USB Interface',
      label: 'USB Interface (not available)',
    });
  });
});

describe('unavailableMessage', () => {
  it('reports nothing for the default and for connected devices', () => {
    expect(unavailableMessage(audioOutput, lists, null)).toBeNull();
    expect(unavailableMessage(audioOutput, lists, 'Speakers')).toBeNull();
  });

  it('names the missing device', () => {
    expect(unavailableMessage(midiInput, lists, 'Pads')).toBe(
      'The midi input "Pads" is not available. Connect it or select another one.',
    );
  });
});
