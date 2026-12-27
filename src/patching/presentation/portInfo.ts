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
  /** The value the patch sets for the port. */
  patchValue?: number | boolean;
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

export function portInfo({ name, side, stream, description, patchValue }: PortFacts): PortInfo {
  if (!description) return { name, facts: [], note: 'Not in the catalog' };

  return {
    name,
    facts: [
      fact('Stream', streamLabel(stream.kind)),
      fact('Value type', stream.valueType ?? UNDETERMINED),
      ...(description.range ? [fact('Range', rangeLabel(description.range))] : []),
      ...(description.options ? [fact('Options', description.options.join(', '))] : []),
      ...(side === 'input' ? inputFacts(stream.kind, description, patchValue) : []),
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

function arityLabel(arity: NonNullable<PortDescription['arity']>, minConnections?: number): string {
  return arity === 'variadic' && minConnections !== undefined ? `variadic, at least ${minConnections}` : arity;
}

function streamLabel(kind: Stream['kind']): string {
  if (kind === 'number') return 'signal or parameter';
  return kind ?? UNDETERMINED;
}
