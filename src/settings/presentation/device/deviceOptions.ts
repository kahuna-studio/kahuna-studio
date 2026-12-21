import { isAvailable, type DeviceKind, type DeviceLists } from '../../domain/Device';

export interface DeviceOption {
  /** The device name; `null` is the system default. */
  value: string | null;
  label: string;
}

export interface DeviceChoice {
  kind: DeviceKind;
  title: string;
  /** What `null` means for this kind. */
  defaultLabel: string;
}

/** The order in which the choices are shown. */
export const DEVICE_CHOICES: DeviceChoice[] = [
  { kind: 'audioOutput', title: 'Audio output', defaultLabel: 'System default' },
  { kind: 'audioInput', title: 'Audio input', defaultLabel: 'System default' },
  { kind: 'midiInput', title: 'MIDI input', defaultLabel: 'None' },
  { kind: 'midiOutput', title: 'MIDI output', defaultLabel: 'None' },
];

/**
 * The options of one select: the default, then the available devices. A selected device that is
 * not connected stays in the list, so the select still shows what is stored.
 */
export function deviceOptions(
  choice: DeviceChoice,
  lists: DeviceLists,
  selected: string | null,
): DeviceOption[] {
  const options: DeviceOption[] = [{ value: null, label: choice.defaultLabel }];
  const names = lists[choice.kind];
  if (selected !== null && !names.includes(selected)) {
    options.push({ value: selected, label: `${selected} (not available)` });
  }
  names.forEach((name) => options.push({ value: name, label: name }));
  return options;
}

/** The message for a selected device that is not connected, or null if there is nothing to report. */
export function unavailableMessage(
  choice: DeviceChoice,
  lists: DeviceLists,
  selected: string | null,
): string | null {
  if (selected === null || isAvailable(lists, choice.kind, selected)) return null;
  return `The ${choice.title.toLowerCase()} "${selected}" is not available. Connect it or select another one.`;
}
