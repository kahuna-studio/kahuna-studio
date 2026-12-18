/**
 * Registry of reasons why the user has to stay on a tile, e.g. a form with unsaved changes.
 * A tile can hold several locks at once; it can be left when all of them are released.
 */
export interface NavigationLocks {
  /** Keeps the user on `tileId` until the returned function is called. */
  lock: (tileId: string, reason: string) => () => void;
  /** Why the user may not leave the tile (the first lock registered), or null if leaving is allowed. */
  reasonToStay: (tileId: string) => string | null;
}

export function createNavigationLocks(): NavigationLocks {
  const locks = new Set<NavigationLock>();

  return {
    lock: (tileId, reason) => {
      const entry = { tileId, reason };
      locks.add(entry);
      return () => {
        locks.delete(entry);
      };
    },
    reasonToStay: (tileId) => {
      for (const entry of locks) {
        if (entry.tileId === tileId) return entry.reason;
      }
      return null;
    },
  };
}

interface NavigationLock {
  tileId: string;
  reason: string;
}
