import type { Unsubscribe } from './EventBus';

/** Read side of a state container. Matches what React's useSyncExternalStore expects. */
export interface ReadableStore<T> {
  get(): T;
  subscribe(listener: () => void): Unsubscribe;
}

/** Minimal observable state holder for application services. Framework-free. */
export class StateStore<T> implements ReadableStore<T> {
  private readonly listeners = new Set<() => void>();
  private state: T;

  constructor(initial: T) {
    this.state = initial;
  }

  public get = (): T => this.state;

  public subscribe = (listener: () => void): Unsubscribe => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  public set(next: T) {
    if (Object.is(next, this.state)) return;
    this.state = next;
    this.listeners.forEach((listener) => listener());
  }
}
