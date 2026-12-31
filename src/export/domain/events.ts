import type { DomainEvent } from '../../shared/domain/DomainEvent';
import type { ExportedInstrument } from './Export';

interface ExportEventOf<T extends string> extends DomainEvent {
  readonly type: T;
  readonly instrument: ExportedInstrument;
}

export type ExportSucceeded = ExportEventOf<'ExportSucceeded'>;
export type ExportFailed = ExportEventOf<'ExportFailed'>;

export type ExportEvent = ExportSucceeded | ExportFailed;

export function exportSucceeded(instrument: ExportedInstrument): ExportSucceeded {
  return { type: 'ExportSucceeded', occurredAt: new Date(), instrument };
}

export function exportFailed(instrument: ExportedInstrument): ExportFailed {
  return { type: 'ExportFailed', occurredAt: new Date(), instrument };
}
