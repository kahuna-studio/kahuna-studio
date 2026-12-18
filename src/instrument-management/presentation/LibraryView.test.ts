import { describe, expect, it } from 'vitest';
import type { InstrumentEntry } from '../application/InstrumentRepository';
import { shortenPath, toLibraryView } from './LibraryView';

function found(name: string, path: string, handle: string): InstrumentEntry {
  return { name, path, status: 'found', metadata: { name, creator: 'me', handle, version: '1.2.0' } };
}

const SOURCES = {
  recent: [found('Velvet Keys', '/home/a/velvet-keys', 'velvet-keys'), found('Sub Bass', '/home/a/sub-bass', 'sub-bass')],
  examples: [found('Sine Pad', '/opt/examples/sine-pad', 'sine-pad')],
};

describe('toLibraryView', () => {
  it('lists recent instruments before read-only examples', () => {
    const view = toLibraryView(SOURCES);
    expect(view.map((section) => section.kind)).toEqual(['recent', 'examples']);
    expect(view.map((section) => section.entries[0].readOnly)).toEqual([false, true]);
  });

  it('leaves out sections without entries', () => {
    expect(toLibraryView({ recent: [], examples: SOURCES.examples }).map((section) => section.kind)).toEqual(['examples']);
    expect(toLibraryView({ recent: [], examples: [] })).toEqual([]);
  });

  it('does not badge found examples, the section already says they are read-only', () => {
    const [, examples] = toLibraryView(SOURCES);
    expect(examples.entries[0]).toMatchObject({ badge: null, openable: true });
  });

  it('shows creator, handle and version of found instruments', () => {
    const [recent] = toLibraryView(SOURCES);
    expect(recent.entries[0]).toMatchObject({ detail: 'me/velvet-keys · 1.2.0', badge: null, openable: true });
  });

  it('marks missing and invalid instruments and does not open them', () => {
    const sources = {
      recent: [
        { name: 'Gone', path: '/home/a/gone', status: 'missing' as const },
        { name: 'Broken', path: '/home/a/broken', status: 'invalid' as const, problem: 'Invalid instrument.toml' },
      ],
      examples: [],
    };

    const [section] = toLibraryView(sources);

    expect(section.entries).toMatchObject([
      { detail: '/home/a/gone', badge: 'Missing', openable: false },
      { detail: 'Invalid instrument.toml', badge: 'Invalid', openable: false },
    ]);
  });
});

describe('shortenPath', () => {
  it('keeps short paths and shortens long ones to the last two segments', () => {
    expect(shortenPath('/home/a/sub-bass')).toBe('/home/a/sub-bass');
    expect(shortenPath('/home/bastian/instruments/velvet-keys')).toBe('…/instruments/velvet-keys');
    expect(shortenPath('C:\\Users\\me\\instruments\\velvet-keys')).toBe('…\\instruments\\velvet-keys');
  });
});
