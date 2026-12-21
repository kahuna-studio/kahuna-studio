import { describe, expect, it } from 'vitest';
import { createNavigationLocks } from './navigationLocks';

describe('navigationLocks', () => {
  it('allows leaving a tile without locks', () => {
    expect(createNavigationLocks().reasonToStay('details')).toBeNull();
  });

  it('keeps the user on the locked tile only', () => {
    const locks = createNavigationLocks();
    locks.lock('details', 'Unsaved changes');

    expect(locks.reasonToStay('details')).toBe('Unsaved changes');
    expect(locks.reasonToStay('patch')).toBeNull();
  });

  it('allows leaving after the lock is released', () => {
    const locks = createNavigationLocks();
    const release = locks.lock('details', 'Unsaved changes');

    release();

    expect(locks.reasonToStay('details')).toBeNull();
  });

  it('keeps the user on the tile until every lock of it is released', () => {
    const locks = createNavigationLocks();
    const releaseFirst = locks.lock('details', 'Details are modified');
    const releaseSecond = locks.lock('details', 'Save as is open');

    releaseFirst();
    expect(locks.reasonToStay('details')).toBe('Save as is open');

    releaseSecond();
    expect(locks.reasonToStay('details')).toBeNull();
  });

  it('ignores a second release of the same lock', () => {
    const locks = createNavigationLocks();
    const release = locks.lock('details', 'Details are modified');
    locks.lock('details', 'Save as is open');

    release();
    release();

    expect(locks.reasonToStay('details')).toBe('Save as is open');
  });
});
