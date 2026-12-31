import type { DomainEvent } from '../../shared/domain/DomainEvent';
import type { ParameterStarts } from './Parameters';

/** The patch of the loaded instrument was loaded or changed in its content; its layout is not part of it. */
export interface PatchChanged extends DomainEvent {
  readonly type: 'PatchChanged';
  /** The text of a `patch.json`, which need not be saved. */
  readonly patch: string;
  readonly parameterStarts: ParameterStarts;
}

export type PatchingEvent = PatchChanged;

export function patchChanged(patch: string, parameterStarts: ParameterStarts): PatchChanged {
  return { type: 'PatchChanged', occurredAt: new Date(), patch, parameterStarts };
}
