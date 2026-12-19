import { describe, expect, it, vi } from 'vitest';
import { openAppFile, type Invoke } from './appStorage';

describe('openAppFile', () => {
  it('reads the file once and writes the whole contents back in order', async () => {
    const calls: Array<[string, Record<string, unknown> | undefined]> = [];
    const invoke = (async (command: string, args?: Record<string, unknown>) => {
      calls.push([command, args]);
      return command === 'read_app_file' ? '{"theme":"blue"}' : undefined;
    }) as Invoke;

    const store = await openAppFile('settings.json', invoke);
    store.write('fontSize', 120);
    store.write('fontSize', 130);
    await vi.waitFor(() => expect(calls).toHaveLength(3));

    expect(store.read('theme')).toBe('blue');
    expect(calls.map(([command]) => command)).toEqual(['read_app_file', 'write_app_file', 'write_app_file']);
    expect(calls[0][1]).toEqual({ name: 'settings.json' });
    expect(JSON.parse(calls[2][1]!.contents as string)).toEqual({ theme: 'blue', fontSize: 130 });
  });

  it('keeps working in memory when the file cannot be read or written', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const invoke = (async () => {
      throw new Error('denied');
    }) as Invoke;

    const store = await openAppFile('settings.json', invoke);
    store.write('theme', 'green');
    await vi.waitFor(() => expect(error).toHaveBeenCalledTimes(2));

    expect(store.read('theme')).toBe('green');
    error.mockRestore();
  });
});
