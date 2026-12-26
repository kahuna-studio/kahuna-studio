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

/** One line per fact, for the tooltip of a port. */
export function portInfo({ name, side, stream, description, patchValue }: PortFacts): string {
  if (!description) return `${name}\nNot in the catalog`;

  return [
    name,
    `Stream: ${streamLabel(stream.kind)}`,
    `Value type: ${stream.valueType ?? UNDETERMINED}`,
    description.range && `Range: ${description.range[0]} … ${description.range[1]}`,
    description.options && `Options: ${description.options.join(', ')}`,
    ...(side === 'input' ? inputLines(description, patchValue) : []),
  ].filter(Boolean).join('\n');
}

const UNDETERMINED = 'that of what is connected';

function inputLines({ arity, minConnections, default: unitDefault }: PortDescription, patchValue?: number | boolean) {
  return [
    arity && `Connection: ${arityLabel(arity, minConnections)}`,
    `Default: ${unitDefault ?? 'none'}`,
    patchValue !== undefined && `Value in patch: ${patchValue}`,
  ];
}

function arityLabel(arity: NonNullable<PortDescription['arity']>, minConnections?: number): string {
  return arity === 'variadic' && minConnections !== undefined ? `variadic, at least ${minConnections}` : arity;
}

function streamLabel(kind: Stream['kind']): string {
  if (kind === 'number') return 'signal or parameter';
  return kind ?? UNDETERMINED;
}
