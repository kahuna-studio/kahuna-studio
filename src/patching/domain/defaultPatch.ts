import { expectOk, type Result } from '../../shared/domain/Result';
import { addNode, connect, EMPTY_PATCH, type Patch, type PatchError } from './Patch';

/** The starting patch of a new instrument: MIDI in → voices → oscillator → audio out. */
export function createDefaultPatch(): Patch {
  const steps: Array<(patch: Patch) => Result<Patch, PatchError>> = [
    (p) => addNode(p, { id: 'midi-in', kind: 'interface', name: 'MIDI Input', inputs: [], outputs: ['notes'] }),
    (p) => addNode(p, { id: 'voices', kind: 'module', name: 'Voice Manager', inputs: ['notes'], outputs: ['voices'] }),
    (p) => addNode(p, { id: 'osc', kind: 'operator', name: 'Oscillator', inputs: ['voices'], outputs: ['audio'] }),
    (p) => addNode(p, { id: 'audio-out', kind: 'interface', name: 'Audio Output', inputs: ['audio'], outputs: [] }),
    (p) => connect(p, { node: 'midi-in', port: 'notes' }, { node: 'voices', port: 'notes' }),
    (p) => connect(p, { node: 'voices', port: 'voices' }, { node: 'osc', port: 'voices' }),
    (p) => connect(p, { node: 'osc', port: 'audio' }, { node: 'audio-out', port: 'audio' }),
  ];
  return steps.reduce((patch, step) => expectOk(step(patch)), EMPTY_PATCH);
}
