/* What the editor tells about a port: its stream, its type and its values. Pure functions. */

import type { PortDescription } from '../domain/Catalog';
import type { PortSide, Stream } from '../domain/Ports';

export interface PortFacts {
  name: string;
  side: PortSide;
  /** What the port carries; a part that is absent is not determined yet. */
  stream: Stream;
  /** Absent for a port the catalog does not name. */
  description?: PortDescription;
  /** The range the compiler derived, which stands in for the one of the description. */
  range?: PortDescription['range'];
  /** The value the patch sets for the port. */
  patchValue?: number | boolean;
  /** For a modulated input whose value is known: that value and the offsets of its modulations. */
  modulation?: { value: number; offsets: readonly { low: number; high: number }[] };
}

/** The content of the tooltip of a port. */
export interface PortInfo {
  name: string;
  facts: PortFact[];
  /** Said instead of facts for a port without a description. */
  note?: string;
}

export interface PortFact {
  label: string;
  value: string;
}

export function portInfo({ name, side, stream, description, range, patchValue, modulation }: PortFacts): PortInfo {
  if (!description) return { name, facts: [], note: 'Not in the catalog' };

  const shownRange = range ?? description.range;
  return {
    name,
    facts: [
      fact('Stream', streamLabel(stream.kind)),
      fact('Value type', stream.valueType ?? UNDETERMINED),
      ...(shownRange ? [fact('Range', rangeLabel(shownRange))] : []),
      ...(description.options ? [fact('Options', description.options.join(', '))] : []),
      ...(side === 'input' ? inputFacts(stream.kind, description, patchValue) : []),
      ...(modulation ? [fact('Modulated span', spanLabel(modulation, description.range))] : []),
    ],
  };
}

const UNDETERMINED = 'that of what is connected';

/* Events are not values, so their inputs have no default. */
function inputFacts(
  kind: Stream['kind'],
  { arity, minConnections, default: unitDefault }: PortDescription,
  patchValue?: number | boolean,
) {
  return [
    ...(arity ? [fact('Connection', arityLabel(arity, minConnections))] : []),
    ...(kind !== 'event' ? [fact('Default', String(unitDefault ?? 'none'))] : []),
    ...(patchValue !== undefined ? [fact('Value in patch', String(patchValue))] : []),
  ];
}

function fact(label: string, value: string): PortFact {
  return { label, value };
}

function rangeLabel([low, high]: NonNullable<PortDescription['range']>): string {
  return `${low ?? '−∞'} … ${high ?? '∞'}`;
}

/* From all modulations at their lowest to all at their highest, within the range of the port. */
function spanLabel(
  { value, offsets }: NonNullable<PortFacts['modulation']>,
  range: PortDescription['range'],
): string {
  const [minimum, maximum] = range ?? [null, null];
  const reach = (pick: (first: number, second: number) => number) => {
    const sum = offsets.reduce((total, { low, high }) => total + pick(low, high), value);
    const limited = Math.min(maximum ?? Infinity, Math.max(minimum ?? -Infinity, sum));
    /* Keeps the noise of binary fractions out of the text. */
    return Number(limited.toPrecision(12));
  };
  return `${reach(Math.min)} … ${reach(Math.max)}`;
}

function arityLabel(arity: NonNullable<PortDescription['arity']>, minConnections?: number): string {
  return arity === 'variadic' && minConnections !== undefined ? `variadic, at least ${minConnections}` : arity;
}

function streamLabel(kind: Stream['kind']): string {
  if (kind === 'number') return 'signal or parameter';
  return kind ?? UNDETERMINED;
}
