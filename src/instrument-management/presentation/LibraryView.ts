import type { InstrumentEntry } from '../application/InstrumentRepository';
import { monogram } from './monogram';

/* View model of the instrument library: sections, filtering, shortened paths. */

export interface LibraryEntryView {
  key: string;
  entry: InstrumentEntry;
  monogram: string;
  /** Path shortened to its last segments, e.g. "…/instruments/velvet-keys". */
  displayPath: string;
  /** "creator/handle · version" of a found instrument; the problem or the path of any other. */
  detail: string;
  /** Examples open read-only; they can be saved as an editable copy. */
  readOnly: boolean;
  /** Instruments that are missing or invalid cannot be opened. */
  badge: 'READ-ONLY' | 'MISSING' | 'INVALID' | null;
  openable: boolean;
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
  const displayPath = shortenPath(entry.path);
  return {
    key: entry.path,
    entry,
    monogram: monogram(entry.name),
    displayPath,
    detail: detailOf(entry, displayPath),
    readOnly,
    badge: badgeOf(entry, readOnly),
    openable: entry.status === 'found',
  };
}

function detailOf(entry: InstrumentEntry, displayPath: string): string {
  if (entry.status === 'invalid') return entry.problem ?? displayPath;
  if (entry.metadata) return `${entry.metadata.creator}/${entry.metadata.handle} · ${entry.metadata.version}`;
  return displayPath;
}

function badgeOf(entry: InstrumentEntry, readOnly: boolean): LibraryEntryView['badge'] {
  if (entry.status === 'missing') return 'MISSING';
  if (entry.status === 'invalid') return 'INVALID';
  return readOnly ? 'READ-ONLY' : null;
}

const VISIBLE_SEGMENTS = 2;

export function shortenPath(path: string): string {
  const segments = path.split('/').filter(Boolean);
  if (segments.length <= VISIBLE_SEGMENTS + 1) return path;
  return `…/${segments.slice(-VISIBLE_SEGMENTS).join('/')}`;
}

/* Every word of the query must appear in the name, the id or the path, case-insensitively. */
function matcher(query: string): (entry: InstrumentEntry) => boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return (entry) => {
    const id = entry.metadata ? `${entry.metadata.creator}/${entry.metadata.handle}` : '';
    const text = `${entry.name} ${id} ${entry.path}`.toLowerCase();
    return words.every((word) => text.includes(word));
  };
}
