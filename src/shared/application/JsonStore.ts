/** Port: small persistent storage of JSON values under string keys. Reads are synchronous. */
export interface JsonStore {
  /** The stored value, or undefined if there is none. */
  read(key: string): unknown;
  write(key: string, value: unknown): void;
}
