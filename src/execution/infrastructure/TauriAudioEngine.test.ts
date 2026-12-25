import { describe, expect, it } from 'vitest';
import type { EngineEvent } from '../application/AudioEngine';
import { TauriAudioEngine, type OpenChannel } from './TauriAudioEngine';
import type { Invoke } from './TauriCpuMonitor';

const target = { name: 'Sine Pad', location: '/x/sine-pad' };

describe('TauriAudioEngine', () => {
  const setup = (startError?: string) => {
    const calls: [string, Record<string, unknown>][] = [];
    const events: EngineEvent[] = [];
    let send: (message: unknown) => void = () => {};
    const invoke = (async (command: string, args: Record<string, unknown>) => {
      calls.push([command, args]);
      if (command === 'live_start' && startError) throw startError;
    }) as Invoke;
    const openChannel: OpenChannel = (onMessage) => {
      send = onMessage as (message: unknown) => void;
      return 'channel';
    };
    const engine = new TauriAudioEngine(invoke, openChannel);
    const start = () => engine.start(target, (event) => events.push(event));
    return { engine, start, calls, events, send: (message: unknown) => send(message) };
  };

  it('starts the instrument and resolves once it is ready', async () => {
    const { start, calls, events, send } = setup();

    const started = start();
    send({ type: 'output', line: 'Compiling' });
    send({ type: 'ready' });
    await started;
    send({ type: 'rejected', error: 'no such unit' });

    expect(calls).toEqual([['live_start', { run: 1, path: '/x/sine-pad', onEvent: 'channel' }]]);
    expect(events).toEqual([{ type: 'output', line: 'Compiling' }, { type: 'rejected', error: 'no such unit' }]);
  });

  it('rejects with the reason if the instrument exits before it is ready', async () => {
    const { start, send } = setup();

    const started = start();
    send({ type: 'exited', reason: 'cargo build failed' });

    await expect(started).rejects.toThrow('cargo build failed');
  });

  it('reports the end of a playing instrument', async () => {
    const { start, events, send } = setup();

    const started = start();
    send({ type: 'ready' });
    await started;
    send({ type: 'exited', reason: 'no audio output' });

    expect(events).toEqual([{ type: 'ended', reason: 'no audio output' }]);
  });

  it('rejects if the compiler cannot be started', async () => {
    const { start } = setup('Cannot run the Kahuna compiler');

    await expect(start()).rejects.toBe('Cannot run the Kahuna compiler');
  });

  it('stops the run it has started', async () => {
    const { engine, start, calls } = setup();

    void start();
    await engine.stop();

    expect(calls[1]).toEqual(['live_stop', { run: 1 }]);
  });
});
