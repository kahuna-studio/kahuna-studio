import { describe, expect, it } from 'vitest';
import { expectOk } from '../../shared/domain/Result';
import { addNode, connect, EMPTY_PATCH, type PatchNode } from './Patch';
import { createDefaultPatch } from './defaultPatch';

const osc: PatchNode = { id: 'osc', kind: 'operator', name: 'Osc', inputs: ['pitch'], outputs: ['out'] };
const amp: PatchNode = { id: 'amp', kind: 'operator', name: 'Amp', inputs: ['in'], outputs: ['out'] };
const twoNodes = expectOk(addNode(expectOk(addNode(EMPTY_PATCH, osc)), amp));

describe('Patch', () => {
  it('rejects duplicate node ids', () => {
    expect(addNode(twoNodes, osc)).toEqual({ ok: false, error: { type: 'duplicate-node', node: 'osc' } });
  });

  it('connects an output to an input', () => {
    const patch = expectOk(connect(twoNodes, { node: 'osc', port: 'out' }, { node: 'amp', port: 'in' }));
    expect(patch.connections).toHaveLength(1);
  });

  it('rejects connections in the wrong direction', () => {
    const result = connect(twoNodes, { node: 'amp', port: 'in' }, { node: 'osc', port: 'out' });
    expect(result).toEqual({ ok: false, error: { type: 'unknown-output', port: { node: 'amp', port: 'in' } } });
  });

  it('allows one connection per input', () => {
    const once = expectOk(connect(twoNodes, { node: 'osc', port: 'out' }, { node: 'amp', port: 'in' }));
    const twice = connect(once, { node: 'amp', port: 'out' }, { node: 'amp', port: 'in' });
    expect(twice.ok).toBe(false);
  });

  it('builds a valid default patch', () => {
    const patch = createDefaultPatch();
    expect(patch.nodes.map((node) => node.id)).toEqual(['midi-in', 'voices', 'osc', 'audio-out']);
    expect(patch.connections).toHaveLength(3);
  });
});
