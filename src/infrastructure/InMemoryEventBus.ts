import type { DomainEvent } from '../shared/domain/DomainEvent';
import type {
  EventHandler,
  EventPublisher,
  EventSubscriber,
  Unsubscribe,
} from '../shared/application/EventBus';

type UntypedHandler<E> = (event: E) => void;

/**
 * Synchronous in-process event bus. Handlers run in subscription order during publish().
 * A failing handler is reported and does not stop the others or the publisher.
 */
export class InMemoryEventBus<E extends DomainEvent> implements EventPublisher<E>, EventSubscriber<E> {
  private readonly handlers = new Map<string, Set<UntypedHandler<E>>>();

  public publish(event: E): void {
    const handlers = [...(this.handlers.get(event.type) ?? [])];
    handlers.forEach((handler) => runIsolated(handler, event));
  }

  public subscribe<T extends E['type']>(type: T, handler: EventHandler<E, T>): Unsubscribe {
    const handlers = this.handlersFor(type);
    const untyped = handler as UntypedHandler<E>;
    handlers.add(untyped);
    return () => {
      handlers.delete(untyped);
    };
  }

  private handlersFor(type: string): Set<UntypedHandler<E>> {
    let handlers = this.handlers.get(type);
    if (!handlers) {
      handlers = new Set();
      this.handlers.set(type, handlers);
    }
    return handlers;
  }
}

function runIsolated<E extends DomainEvent>(handler: UntypedHandler<E>, event: E) {
  try {
    handler(event);
  } catch (error) {
    console.error(`Handler for ${event.type} failed`, error);
  }
}
