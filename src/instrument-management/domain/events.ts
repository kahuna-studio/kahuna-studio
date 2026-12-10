import type { DomainEvent } from '../../shared/domain/DomainEvent';
import type { Instrument, InstrumentAccess } from './Instrument';

/** What other contexts learn about an instrument. Deliberately smaller than the entity. */
export interface InstrumentReference {
  readonly location: string;
  readonly name: string;
  readonly handle: string;
  readonly access: InstrumentAccess;
}

interface InstrumentEventOf<T extends string> extends DomainEvent {
  readonly type: T;
  readonly instrument: InstrumentReference;
}

export type InstrumentCreated = InstrumentEventOf<'InstrumentCreated'>;
export type InstrumentOpened = InstrumentEventOf<'InstrumentOpened'>;
/** The details of the loaded instrument were changed and saved. */
export type InstrumentUpdated = InstrumentEventOf<'InstrumentUpdated'>;
export type InstrumentClosed = InstrumentEventOf<'InstrumentClosed'>;

/**
 * The loaded instrument was saved to a new location and the session continues with the copy.
 * Not a close/open: whatever is loaded for `previous` carries over to `instrument`.
 */
export interface InstrumentSavedAs extends InstrumentEventOf<'InstrumentSavedAs'> {
  readonly previous: InstrumentReference;
}

export type InstrumentEvent =
  | InstrumentCreated
  | InstrumentOpened
  | InstrumentUpdated
  | InstrumentSavedAs
  | InstrumentClosed;

export function instrumentCreated(instrument: Instrument): InstrumentCreated {
  return instrumentEvent('InstrumentCreated', instrument);
}

export function instrumentOpened(instrument: Instrument): InstrumentOpened {
  return instrumentEvent('InstrumentOpened', instrument);
}

export function instrumentUpdated(instrument: Instrument): InstrumentUpdated {
  return instrumentEvent('InstrumentUpdated', instrument);
}

export function instrumentSavedAs(previous: Instrument, copy: Instrument): InstrumentSavedAs {
  return { ...instrumentEvent('InstrumentSavedAs', copy), previous: referenceTo(previous) };
}

export function instrumentClosed(instrument: Instrument): InstrumentClosed {
  return instrumentEvent('InstrumentClosed', instrument);
}

function instrumentEvent<T extends InstrumentEvent['type']>(type: T, instrument: Instrument): InstrumentEventOf<T> {
  return { type, occurredAt: new Date(), instrument: referenceTo(instrument) };
}

function referenceTo(instrument: Instrument): InstrumentReference {
  return {
    location: instrument.location,
    name: instrument.name,
    handle: instrument.handle,
    access: instrument.access,
  };
}
