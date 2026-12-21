import type { Instrument } from '../../../domain/Instrument';

/* View model of the header of the loaded instrument. */

export interface InstrumentDetailsView {
  name: string;
  /** "creator/handle", the instrument's package identity. */
  identity: string;
  version: string;
  readOnly: boolean;
}

export function toDetailsView(instrument: Instrument): InstrumentDetailsView {
  return {
    name: instrument.name,
    identity: `${instrument.creator}/${instrument.handle}`,
    version: `v${instrument.version}`,
    readOnly: instrument.access === 'read-only',
  };
}
