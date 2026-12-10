/** Something that happened in a domain, named in past tense. Immutable once created. */
export interface DomainEvent {
  readonly type: string;
  readonly occurredAt: Date;
}
