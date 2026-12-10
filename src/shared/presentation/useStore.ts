import { useSyncExternalStore } from 'react';
import type { ReadableStore } from '../application/StateStore';

/** Subscribes a component to an application store. */
export function useStore<T>(store: ReadableStore<T>): T {
  return useSyncExternalStore(store.subscribe, store.get);
}
