/* The values of parameters: what the form of a parameter accepts, and where its knob stands.
   Pure functions. */

import type { ParameterSettings } from '../../domain/PatchEditing';
import type { DefaultValue } from '../../domain/Patch';
import type { ParameterSlot } from '../view/PatchView';

/** The fields of the form; numbers are texts while they are typed. */
export interface ParameterDraft {
  name: string;
  low: string;
  high: string;
  start: string;
}

export type ReadDraft = { settings: ParameterSettings; problem?: never } | { problem: string; settings?: never };

export interface Knob {
  range: readonly [number, number];
  skew: number;
}

export function draftOf({ parameter, start, portRange }: ParameterSlot, suggestedName: string): ParameterDraft {
  const [low, high] = parameter?.range ?? portRange;
  return {
    name: parameter?.name ?? suggestedName,
    low: textOf(low),
    high: textOf(high),
    start: textOf(start ?? low),
  };
}

/** What the draft means for the patch, or why it can't be applied. */
export function readDraft(slot: ParameterSlot, draft: ParameterDraft): ReadDraft {
  const name = draft.name.trim();
  if (name === '') return { problem: 'Give the parameter a name.' };
  if (slot.type === 'boolean') {
    const start = draft.start === 'true';
    return { settings: { name, ...(start !== slot.start && { start }) } };
  }

  const [low, high, start] = [draft.low, draft.high, draft.start].map(numberOf);
  if (low === null || high === null || low >= high) {
    return { problem: 'The range needs a smaller and a larger number.' };
  }
  if (start === null || start < low || start > high) return { problem: 'The start value has to lie in the range.' };

  const isPortRange = low === slot.portRange[0] && high === slot.portRange[1];
  return {
    settings: {
      name,
      ...(!isPortRange && { range: [low, high] as const }),
      ...(start !== slot.start && { start }),
    },
  };
}

/** `null` for a switch, and for a number without a range, which the compiler reports. */
export function knobOf({ type, parameter, portRange }: ParameterSlot): Knob | null {
  const [low, high] = parameter?.range ?? portRange;
  if (type !== 'number' || low === null || high === null || low >= high) return null;
  return { range: [low, high], skew: parameter?.skew && parameter.skew > 0 ? parameter.skew : 1 };
}

/** From 0 to 1, as a host divides a knob. */
export function positionOf({ range: [low, high], skew }: Knob, value: number): number {
  const share = Math.min(1, Math.max(0, (value - low) / (high - low)));
  return share ** skew;
}

export function valueAt({ range: [low, high], skew }: Knob, position: number): number {
  return shortened(low + (high - low) * position ** (1 / skew));
}

export function valueText(value: DefaultValue | undefined, unit?: string): string {
  if (value === undefined) return '–';
  if (typeof value === 'boolean') return value ? 'on' : 'off';
  return unit ? `${shortened(value)} ${unit}` : String(shortened(value));
}

/* Enough digits for a knob, without the noise of binary fractions. */
function shortened(value: number): number {
  return Number(value.toPrecision(4));
}

function textOf(value: DefaultValue | null | undefined): string {
  return value === null || value === undefined ? '' : String(value);
}

/* A decimal comma is read as a point; `null` for what is no number. */
function numberOf(text: string): number | null {
  const trimmed = text.trim().replace(',', '.');
  const number = Number(trimmed);
  return trimmed !== '' && Number.isFinite(number) ? number : null;
}
