import type { InstrumentEntry, InstrumentRepository, NewInstrumentDefaults } from './InstrumentRepository';

/** Read-only questions the views ask. No state changes, no events. */
export class InstrumentQueries {
  private readonly repository: InstrumentRepository;

  constructor(repository: InstrumentRepository) {
    this.repository = repository;
  }

  recent(): Promise<InstrumentEntry[]> {
    return this.repository.recent();
  }

  examples(): Promise<InstrumentEntry[]> {
    return this.repository.examples();
  }

  newInstrumentDefaults(): NewInstrumentDefaults {
    return this.repository.newInstrumentDefaults();
  }
}
