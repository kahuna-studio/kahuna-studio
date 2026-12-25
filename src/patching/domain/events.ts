import type { DomainEvent } from '../../shared/domain/DomainEvent';

/** The patch of the loaded instrument was loaded or changed in its content; its layout is not part of it. */
export interface PatchChanged extends DomainEvent {
  readonly type: 'PatchChanged';
  /** The text of a `patch.json`, which need not be saved. */
  readonly patch: string;
}

export type PatchingEvent = PatchChanged;

export function patchChanged(patch: string): PatchChanged {
  return { type: 'PatchChanged', occurredAt: new Date(), patch };
}
