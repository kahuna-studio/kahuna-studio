import type { InstrumentEntry } from '../application/InstrumentRepository';
import { getSegmentsOf, getSeparatorOf } from '../domain/DirectoryPath';

/* View model of the instrument library: recent instruments and examples, shortened paths. */

export interface LibraryEntryView {
  key: string;
  entry: InstrumentEntry;
  /** Path shortened to its last segments, e.g. "…/instruments/velvet-keys". */
  displayPath: string;
  /** "creator/handle · version" of a found instrument; the problem or the path of any other. */
  detail: string;
  /** Examples open read-only; they can be saved as an editable copy. */
  readOnly: boolean;
  /** Instruments that are missing or invalid cannot be opened. */
  badge: 'Missing' | 'Invalid' | null;
  openable: boolean;
}

export interface LibrarySection {
  kind: 'recent' | 'examples';
  title: string;
  /** What opening an entry of this section means. */
  hint?: string;
  entries: LibraryEntryView[];
}

export interface LibrarySources {
  recent: readonly InstrumentEntry[];
  examples: readonly InstrumentEntry[];
}

/** Sections without entries are left out; an empty result means "no instruments to show". */
export function toLibraryView(sources: LibrarySources): LibrarySection[] {
  const sections: LibrarySection[] = [
    { kind: 'recent', title: 'Recent', entries: sources.recent.map((entry) => toEntryView(entry, false)) },
    {
      kind: 'examples',
      title: 'Examples',
      hint: 'Examples open read-only. Use “Save as …” to work on your own copy.',
      entries: sources.examples.map((entry) => toEntryView(entry, true)),
    },
  ];
  return sections.filter((section) => section.entries.length > 0);
}

function toEntryView(entry: InstrumentEntry, readOnly: boolean): LibraryEntryView {
  const displayPath = shortenPath(entry.path);
  return {
    key: entry.path,
    entry,
    displayPath,
    detail: detailOf(entry, displayPath),
    readOnly,
    badge: badgeOf(entry),
    openable: entry.status === 'found',
  };
}

function detailOf(entry: InstrumentEntry, displayPath: string): string {
  if (entry.status === 'invalid') return entry.problem ?? displayPath;
  if (entry.metadata) return `${entry.metadata.creator}/${entry.metadata.handle} · ${entry.metadata.version}`;
  return displayPath;
}

function badgeOf(entry: InstrumentEntry): LibraryEntryView['badge'] {
  if (entry.status === 'missing') return 'Missing';
  if (entry.status === 'invalid') return 'Invalid';
  return null;
}

const VISIBLE_SEGMENTS = 2;

export function shortenPath(path: string): string {
  const segments = getSegmentsOf(path);
  if (segments.length <= VISIBLE_SEGMENTS + 1) return path;
  const separator = getSeparatorOf(path);
  return `…${separator}${segments.slice(-VISIBLE_SEGMENTS).join(separator)}`;
}
