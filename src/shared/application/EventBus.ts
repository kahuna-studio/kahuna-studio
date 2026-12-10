import type { DomainEvent } from '../domain/DomainEvent';

/* Ports for publishing and observing domain events. Contexts depend on these interfaces
   typed with their own events; the composition root provides one bus for all of them. */

export type Unsubscribe = () => void;

export type EventHandler<E extends DomainEvent, T extends E['type']> = (event: Extract<E, { type: T }>) => void;

export interface EventPublisher<E extends DomainEvent> {
  publish(event: E): void;
}

export interface EventSubscriber<E extends DomainEvent> {
  subscribe<T extends E['type']>(type: T, handler: EventHandler<E, T>): Unsubscribe;
}
