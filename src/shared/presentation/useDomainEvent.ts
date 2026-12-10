import { useEffect, useLayoutEffect, useRef } from 'react';
import type { DomainEvent } from '../domain/DomainEvent';
import type { EventHandler, EventSubscriber } from '../application/EventBus';

/** Runs `handler` for every event of `type` while the component is mounted. */
export function useDomainEvent<E extends DomainEvent, T extends E['type']>(
  events: EventSubscriber<E>,
  type: T,
  handler: EventHandler<E, T>,
) {
  const handlerRef = useRef(handler);

  useLayoutEffect(() => {
    handlerRef.current = handler;
  });

  useEffect(() => events.subscribe(type, (event) => handlerRef.current(event)), [events, type]);
}
