import { describe, expect, it } from 'vitest';
import type { EngineEvent, IoFrame } from '../application/AudioEngine';
import { TauriAudioEngine, type OpenChannel, type RunDevices } from './TauriAudioEngine';
import type { Invoke } from './TauriCpuMonitor';

const target = { name: 'Sine Pad', location: '/x/sine-pad' };
const devices = { audioOutput: 'Speakers', audioInput: null, midiInput: 'Keys', midiOutput: null };

describe('TauriAudioEngine', () => {
  const setup = (startError?: string) => {
    const calls: [string, Record<string, unknown>][] = [];
    const events: EngineEvent[] = [];
    let send: (message: unknown) => void = () => {};
    let selected: RunDevices = devices;
    const invoke = (async (command: string, args: Record<string, unknown>) => {
      calls.push([command, args]);
      if (command === 'live_start' && startError) throw startError;
    }) as Invoke;
    const openChannel: OpenChannel = (onMessage) => {
      send = onMessage as (message: unknown) => void;
      return 'channel';
    };
    const engine = new TauriAudioEngine(invoke, openChannel, () => selected);
    const start = () => engine.start(target, (event) => events.push(event));
    const select = (selection: RunDevices) => {
      selected = selection;
    };
    return { engine, start, calls, events, select, send: (message: unknown) => send(message) };
  };

  it('starts the instrument and resolves once it is ready', async () => {
    const { start, calls, events, send } = setup();

    const started = start();
    send({ type: 'output', line: 'Compiling' });
    send({ type: 'ready' });
    await started;
    send({ type: 'rejected', error: 'no such unit' });

    expect(calls).toEqual([['live_start', { run: 1, path: '/x/sine-pad', devices, onEvent: 'channel' }]]);
    expect(events).toEqual([{ type: 'output', line: 'Compiling' }, { type: 'rejected', error: 'no such unit' }]);
  });

  it('starts every run with the devices selected at that moment', () => {
    const { start, calls, select } = setup();
    const other = { ...devices, audioOutput: 'Headphones' };

    void start();
    select(other);
    void start();

    expect(calls.map(([, args]) => args.devices)).toEqual([devices, other]);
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

  const playing = async () => {
    const context = setup();
    const started = context.start();
    context.send({ type: 'ready' });
    await started;
    const settled = () => new Promise((resolve) => setTimeout(resolve));
    return { ...context, settled };
  };

  it('sends a patch given while starting once the instrument plays', async () => {
    const { engine, start, calls, send } = setup();

    const started = start();
    engine.update('first');
    engine.update('second');
    send({ type: 'ready' });
    await started;
    await Promise.resolve();

    expect(calls.slice(1)).toEqual([['live_patch', { run: 1, patch: 'second' }]]);
  });

  it('reports only the reply to the latest patch', async () => {
    const { engine, events, send, settled } = await playing();

    engine.update('first');
    engine.update('second');
    await settled();
    send({ type: 'rejected', error: 'the saved patch' });
    send({ type: 'rejected', error: 'first' });
    send({ type: 'applied' });

    expect(events).toEqual([{ type: 'applied' }]);
  });

  it('passes on the frames of the current run and silence once it is over', async () => {
    const { engine, send } = await playing();
    const frames: IoFrame[] = [];
    engine.onFrame((frame) => frames.push(frame));
    const io = { type: 'io', audio_in: 0.1, audio_out: 0.5, midi_in: true, midi_out: false };

    send(io);
    await engine.stop();
    send(io);

    expect(frames).toEqual([
      { audioIn: 0.1, audioOut: 0.5, midiIn: true, midiOut: false },
      { audioIn: 0, audioOut: 0, midiIn: false, midiOut: false },
    ]);
  });

  it('plays demo notes and sends nothing after a stop', async () => {
    const { engine, calls, settled } = await playing();

    engine.playDemo();
    await engine.stop();
    engine.update('late');
    engine.playDemo();
    await settled();

    expect(calls.slice(1).map(([command]) => command)).toEqual(['live_demo', 'live_stop']);
  });
});
