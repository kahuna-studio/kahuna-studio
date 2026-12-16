import { useState } from 'react';
import { useWorkbench } from '../../workbench';
import { useAsync } from '../../shared/presentation/useAsync';
import { useInstrumentManagement } from './InstrumentManagementContext';
import { toLibraryView, type LibraryEntryView } from './LibraryView';
import { SESSION_MESSAGES } from './messages';
import './InstrumentLibrary.css';

/** Shown while no instrument is loaded: open a recent one or an example, or start a new one. */
export function InstrumentLibrary({ onNew }: { onNew: () => void }) {
  const { session, queries, dialogs } = useInstrumentManagement();
  const { notify } = useWorkbench();
  const [query, setQuery] = useState('');

  const recent = useAsync(() => queries.recent(), []);
  const examples = useAsync(() => queries.examples(), []);
  const sections = toLibraryView({ recent: recent ?? [], examples: examples ?? [] }, query);

  const open = (path: string) => {
    session.open(path)
      .then((result) => !result.ok && notify.error(SESSION_MESSAGES[result.error]))
      .catch((error: Error) => notify.error(error.message));
  };
  const openFromDisk = () => {
    dialogs.chooseInstrumentFolder()
      .then((path) => path && open(path))
      .catch((error: Error) => notify.info(error.message));
  };

  return (
    <div className="instrument-panel library">
      <header className="library-toolbar">
        <input
          type="search"
          placeholder="Filter instruments"
          aria-label="Filter instruments"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <button className="btn" type="button" onClick={openFromDisk}>Open …</button>
        <button className="btn primary" type="button" onClick={onNew}>＋ New instrument</button>
      </header>

      <div className="library-sections">
        {sections.map((section) => (
          <section key={section.title} aria-label={section.title}>
            <p className="section-title">{section.title}</p>
            {section.entries.map((view) => (
              <LibraryEntry key={view.key} view={view} onOpen={() => open(view.entry.path)} />
            ))}
          </section>
        ))}
      </div>
      {sections.length === 0 && recent && examples && (
        <p className="library-empty">No instrument matches “{query}”.</p>
      )}
    </div>
  );
}

function LibraryEntry({ view, onOpen }: { view: LibraryEntryView; onOpen: () => void }) {
  return (
    <button className="library-entry" onClick={onOpen} type="button" disabled={!view.openable}>
      <span className="monogram small" aria-hidden>{view.monogram}</span>
      <span className="library-entry-text">
        <strong>{view.entry.name}</strong>
        <small title={view.entry.path}>{view.detail}</small>
      </span>
      {view.badge && <span className={`badge ${view.openable ? '' : 'warn'}`}>{view.badge}</span>}
    </button>
  );
}
