import { describe, expect, it } from 'vitest';
import type { InstrumentEntry } from '../application/InstrumentRepository';
import { shortenPath, toLibraryView } from './LibraryView';
import { monogram } from './monogram';

function found(name: string, path: string, handle: string): InstrumentEntry {
  return { name, path, status: 'found', metadata: { name, creator: 'me', handle, version: '1.2.0', libraries: [] } };
}

const SOURCES = {
  recent: [found('Velvet Keys', '/home/a/velvet-keys', 'velvet-keys'), found('Sub Bass', '/home/a/sub-bass', 'sub-bass')],
  examples: [found('Sine Pad', '/opt/examples/sine-pad', 'sine-pad')],
};

describe('toLibraryView', () => {
  it('lists recent instruments before read-only examples', () => {
    const view = toLibraryView(SOURCES, '');
    expect(view.map((section) => section.title)).toEqual(['RECENT', 'EXAMPLES']);
    expect(view.map((section) => section.entries[0].readOnly)).toEqual([false, true]);
  });

  it('filters by every word in name or path and drops empty sections', () => {
    const view = toLibraryView(SOURCES, 'BASS home');
    expect(view).toHaveLength(1);
    expect(view[0].entries.map((entry) => entry.entry.name)).toEqual(['Sub Bass']);
    expect(toLibraryView(SOURCES, 'organ')).toEqual([]);
  });

  it('also matches the id of the instrument', () => {
    expect(toLibraryView(SOURCES, 'me/sub')[0].entries.map((entry) => entry.entry.name)).toEqual(['Sub Bass']);
  });

  it('shows creator, handle and version of found instruments', () => {
    const [recent] = toLibraryView(SOURCES, '');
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

    const [section] = toLibraryView(sources, '');

    expect(section.entries).toMatchObject([
      { detail: '/home/a/gone', badge: 'MISSING', openable: false },
      { detail: 'Invalid instrument.toml', badge: 'INVALID', openable: false },
    ]);
  });
});

describe('monogram', () => {
  it('uses the first letters of the first two words', () => {
    expect(monogram('Velvet Keys')).toBe('VK');
    expect(monogram('wavetable-pad')).toBe('WP');
    expect(monogram('Bass')).toBe('BA');
    expect(monogram('  ')).toBe('?');
  });
});

describe('shortenPath', () => {
  it('keeps short paths and shortens long ones to the last two segments', () => {
    expect(shortenPath('/home/a/sub-bass')).toBe('/home/a/sub-bass');
    expect(shortenPath('/home/bastian/instruments/velvet-keys')).toBe('…/instruments/velvet-keys');
  });
});
