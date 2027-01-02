/* Which inputs can be given a value or be modulated, so that the editor offers it only there.
   Pure functions. */

import type { PortDescription } from './Catalog';
import type { PatchNode } from './Patch';
import type { Stream } from './Ports';

export type ValueInput = 'number' | 'boolean';

/**
 * The type of the value an input can be given in the `defaults` of the patch, `null` if it takes
 * none. Parameter inputs of units and the inputs of operators have values, those of an input that
 * takes several connections one per connection.
 */
export function valueInputOf(node: PatchNode, port: PortDescription): ValueInput | null {
  const isUnit = node.kind !== 'interface' && node.kind !== 'merge';
  if (!isUnit || (port.kind !== 'parameter' && port.kind !== 'number')) return null;
  if (port.valueType === 'f32') return 'number';
  return port.valueType === 'bool' ? 'boolean' : null;
}

/** Whether modulations can lead to the input: the `f32` parameter inputs of modules. */
export function acceptsModulation(node: PatchNode, port: PortDescription): boolean {
  return node.kind === 'module' && port.kind === 'parameter' && port.valueType === 'f32' && port.arity !== 'variadic';
}

/** Whether what an output provides can modulate: signals and parameters of `f32`. */
export function canModulate(source: Stream): boolean {
  return source.kind !== 'event' && (source.valueType === undefined || source.valueType === 'f32');
}
