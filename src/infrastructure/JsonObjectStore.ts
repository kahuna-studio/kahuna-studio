import type { JsonStore } from '../shared/application/JsonStore';

/**
 * A JsonStore that keeps all values in memory and hands the whole contents, as the text of one JSON
 * object, to `persist` after every write. Where the text goes is up to the caller.
 */
export class JsonObjectStore implements JsonStore {
  private readonly values: Record<string, unknown>;
  private readonly persist: (json: string) => void;

  /** `json` is the persisted text; text that is missing or not a JSON object starts an empty store. */
  constructor(json: string | null, persist: (json: string) => void) {
    this.values = parseObject(json);
    this.persist = persist;
  }

  public read(key: string): unknown {
    return this.values[key];
  }

  public write(key: string, value: unknown): void {
    this.values[key] = value;
    this.persist(JSON.stringify(this.values, null, 2));
  }
}

function parseObject(json: string | null): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(json ?? '{}');
    return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)
      ? { ...(parsed as Record<string, unknown>) }
      : {};
  } catch {
    return {};
  }
}
