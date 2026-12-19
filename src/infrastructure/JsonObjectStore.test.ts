import { describe, expect, it } from 'vitest';
import { JsonObjectStore } from './JsonObjectStore';

describe('JsonObjectStore', () => {
  it('reads the values of the persisted text', () => {
    const store = new JsonObjectStore('{"theme":"blue","fontSize":110}', () => {});

    expect(store.read('theme')).toBe('blue');
    expect(store.read('fontSize')).toBe(110);
    expect(store.read('other')).toBeUndefined();
  });

  it('starts empty without usable text', () => {
    for (const json of [null, '', '{ not json', '[1, 2]', '"text"', 'null']) {
      expect(new JsonObjectStore(json, () => {}).read('theme')).toBeUndefined();
    }
  });

  it('persists all values after every write and reads back what was written', () => {
    const persisted: string[] = [];
    const store = new JsonObjectStore('{"theme":"blue"}', (json) => persisted.push(json));

    store.write('fontSize', 120);
    store.write('recent', [{ path: '/a' }]);

    expect(store.read('fontSize')).toBe(120);
    expect(persisted.map((json) => JSON.parse(json))).toEqual([
      { theme: 'blue', fontSize: 120 },
      { theme: 'blue', fontSize: 120, recent: [{ path: '/a' }] },
    ]);
  });
});
