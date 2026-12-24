/* Which inputs can be given a value or be modulated, so that the editor offers it only there.
   Pure functions. */

import type { PortDescription } from './Catalog';
import type { PatchNode } from './Patch';
import type { Stream } from './Ports';

export type ValueInput = 'number' | 'boolean';

/**
 * The type of the value an input can be given in the `defaults` of the patch, `null` if it takes
 * none. Only parameter inputs of modules and the inputs of operators have values.
 */
export function valueInputOf(node: PatchNode, port: PortDescription): ValueInput | null {
  const takesValues = (node.kind === 'module' || node.kind === 'operator')
    && (port.kind === 'parameter' || port.kind === 'number')
    && port.arity !== 'variadic';
  if (!takesValues) return null;
  if (port.valueType === 'f32') return 'number';
  return port.valueType === 'bool' ? 'boolean' : null;
}

/** Whether cables with an `amount` can lead to the input: the `f32` parameter inputs of modules. */
export function acceptsModulation(node: PatchNode, port: PortDescription): boolean {
  return node.kind === 'module' && port.kind === 'parameter' && port.valueType === 'f32' && port.arity !== 'variadic';
}

/** Whether what an output provides can modulate: signals and parameters of `f32`. */
export function canModulate(source: Stream): boolean {
  return source.kind !== 'event' && (source.valueType === undefined || source.valueType === 'f32');
}
