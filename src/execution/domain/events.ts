import type { DomainEvent } from '../../shared/domain/DomainEvent';
import type { ExecutionTarget } from './Execution';

interface ExecutionEventOf<T extends string> extends DomainEvent {
  readonly type: T;
  readonly target: ExecutionTarget;
}

export type ExecutionStarted = ExecutionEventOf<'ExecutionStarted'>;
export type ExecutionStopped = ExecutionEventOf<'ExecutionStopped'>;

export type ExecutionEvent = ExecutionStarted | ExecutionStopped;

export function executionStarted(target: ExecutionTarget): ExecutionStarted {
  return { type: 'ExecutionStarted', occurredAt: new Date(), target };
}

export function executionStopped(target: ExecutionTarget): ExecutionStopped {
  return { type: 'ExecutionStopped', occurredAt: new Date(), target };
}
