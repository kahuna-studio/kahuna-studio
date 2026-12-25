import type { DomainEvent } from '../../shared/domain/DomainEvent';
import type { ExecutionTarget } from './Execution';

interface ExecutionEventOf<T extends string> extends DomainEvent {
  readonly type: T;
  readonly target: ExecutionTarget;
}

export type ExecutionStarted = ExecutionEventOf<'ExecutionStarted'>;
export type ExecutionStopped = ExecutionEventOf<'ExecutionStopped'>;

/** The run could not start or ended on its own. */
export type ExecutionFailed = ExecutionEventOf<'ExecutionFailed'>;
/** The engine runs but does not play the patch. */
export type PatchRejected = ExecutionEventOf<'PatchRejected'>;

/** The engine plays the patch again after having rejected it. */
export type PatchAccepted = ExecutionEventOf<'PatchAccepted'>;

export type ExecutionEvent = ExecutionStarted | ExecutionStopped | ExecutionFailed | PatchRejected | PatchAccepted;

export function executionStarted(target: ExecutionTarget): ExecutionStarted {
  return { type: 'ExecutionStarted', occurredAt: new Date(), target };
}

export function executionStopped(target: ExecutionTarget): ExecutionStopped {
  return { type: 'ExecutionStopped', occurredAt: new Date(), target };
}

export function executionFailed(target: ExecutionTarget): ExecutionFailed {
  return { type: 'ExecutionFailed', occurredAt: new Date(), target };
}

export function patchRejected(target: ExecutionTarget): PatchRejected {
  return { type: 'PatchRejected', occurredAt: new Date(), target };
}

export function patchAccepted(target: ExecutionTarget): PatchAccepted {
  return { type: 'PatchAccepted', occurredAt: new Date(), target };
}
