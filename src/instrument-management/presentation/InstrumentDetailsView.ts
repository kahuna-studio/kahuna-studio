import type { Instrument } from '../domain/Instrument';
import { monogram } from './monogram';

/* View model of the header and fixed facts of the loaded instrument. */

export interface InstrumentDetailsView {
  monogram: string;
  name: string;
  /** "creator/handle", the instrument's package identity. */
  identity: string;
  version: string;
  readOnly: boolean;
  /** Facts that define the folder and can only change through "save as". */
  fixedFacts: { label: string; value: string }[];
  libraries: readonly string[];
}

export function toDetailsView(instrument: Instrument): InstrumentDetailsView {
  return {
    monogram: monogram(instrument.name),
    name: instrument.name,
    identity: `${instrument.creator}/${instrument.handle}`,
    version: `v${instrument.version}`,
    readOnly: instrument.access === 'read-only',
    fixedFacts: [
      { label: 'HANDLE', value: instrument.handle },
      { label: 'LOCATION', value: instrument.location },
    ],
    libraries: instrument.libraries,
  };
}
