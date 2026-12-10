import type { InstrumentEntry } from '../application/InstrumentRepository';
import { monogram } from './monogram';

/* View model of the instrument library: sections, filtering, shortened paths. */

export interface LibraryEntryView {
  key: string;
  entry: InstrumentEntry;
  monogram: string;
  /** Path shortened to its last segments, e.g. "…/instruments/velvet-keys". */
  displayPath: string;
  /** Examples open read-only; they can be saved as an editable copy. */
  readOnly: boolean;
}

export interface LibrarySection {
  title: string;
  entries: LibraryEntryView[];
}

export interface LibrarySources {
  recent: readonly InstrumentEntry[];
  examples: readonly InstrumentEntry[];
}

/** Sections without matches are left out; an empty result means "nothing matches". */
export function toLibraryView(sources: LibrarySources, query: string): LibrarySection[] {
  const matches = matcher(query);
  const section = (title: string, entries: readonly InstrumentEntry[], readOnly: boolean): LibrarySection => ({
    title,
    entries: entries.filter(matches).map((entry) => toEntryView(entry, readOnly)),
  });

  return [section('RECENT', sources.recent, false), section('EXAMPLES', sources.examples, true)]
    .filter((candidate) => candidate.entries.length > 0);
}

function toEntryView(entry: InstrumentEntry, readOnly: boolean): LibraryEntryView {
  return {
    key: entry.path,
    entry,
    monogram: monogram(entry.name),
    displayPath: shortenPath(entry.path),
    readOnly,
  };
}

const VISIBLE_SEGMENTS = 2;

export function shortenPath(path: string): string {
  const segments = path.split('/').filter(Boolean);
  if (segments.length <= VISIBLE_SEGMENTS + 1) return path;
  return `…/${segments.slice(-VISIBLE_SEGMENTS).join('/')}`;
}

/* Every word of the query must appear in the name or the path, case-insensitively. */
function matcher(query: string): (entry: InstrumentEntry) => boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return (entry) => {
    const text = `${entry.name} ${entry.path}`.toLowerCase();
    return words.every((word) => text.includes(word));
  };
}
