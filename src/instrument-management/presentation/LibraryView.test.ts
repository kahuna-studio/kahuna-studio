import { describe, expect, it } from 'vitest';
import { shortenPath, toLibraryView } from './LibraryView';
import { monogram } from './monogram';

const SOURCES = {
  recent: [{ name: 'Velvet Keys', path: '/home/a/velvet-keys' }, { name: 'Sub Bass', path: '/home/a/sub-bass' }],
  examples: [{ name: 'Sine Pad', path: '/opt/examples/sine-pad' }],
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
