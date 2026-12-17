import type { InstrumentEntry, InstrumentRepository, NewInstrumentDefaults } from './InstrumentRepository';

/** Read-only questions the views ask. No state changes, no events. */
export class InstrumentQueries {
  private readonly repository: InstrumentRepository;

  constructor(repository: InstrumentRepository) {
    this.repository = repository;
  }

  public recent(): Promise<InstrumentEntry[]> {
    return this.repository.recent();
  }

  public examples(): Promise<InstrumentEntry[]> {
    return this.repository.examples();
  }

  public newInstrumentDefaults(): NewInstrumentDefaults {
    return this.repository.newInstrumentDefaults();
  }
}
