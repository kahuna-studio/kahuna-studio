import { useWorkbench } from '../../../../workbench';
import { useAsync } from '../../../../shared/presentation/useAsync';
import { useStore } from '../../../../shared/presentation/useStore';
import { useInstrumentManagement } from '../../shared/InstrumentManagementContext';
import { type LibraryEntryView, type LibrarySection, toLibraryView } from './LibraryView';
import { SESSION_MESSAGES } from '../../shared/messages';
import './InstrumentLibrary.css';

/** Open or create an instrument: recent instruments as a list, examples as a grid. */
export function InstrumentLibrary({ onNew }: { onNew: () => void }) {
  const { session, queries, dialogs } = useInstrumentManagement();
  const { notify } = useWorkbench();
  const loaded = useStore(session.current);

  // Saving, moving and opening change the recent list, so it is read again for every loaded instrument.
  const recent = useAsync(() => queries.recent(), [loaded]);
  const examples = useAsync(() => queries.examples(), []);
  const sections = toLibraryView({ recent: recent ?? [], examples: examples ?? [] });
  const isLoading = recent === undefined || examples === undefined;

  const open = (path: string) => {
    session.open(path)
      .then((result) => !result.ok && result.error !== 'cancelled' && notify.error(SESSION_MESSAGES[result.error]))
      .catch((error: Error) => notify.error(error.message));
  };
  const openFromDisk = () => {
    dialogs.chooseInstrumentDirectory()
      .then((path) => path && open(path))
      .catch((error: Error) => notify.info(error.message));
  };

  return (
    <div className="library">
      <header className="library-toolbar">
        <button className="btn primary" type="button" onClick={onNew}>＋ New instrument</button>
        <button className="btn" type="button" onClick={openFromDisk}>Open from disk …</button>
      </header>

      {sections.map((section) => (
        <LibrarySectionView key={section.kind} section={section} loadedPath={loaded?.location} onOpen={open} />
      ))}
      {!isLoading && sections.length === 0 && (
        <p className="library-empty">No instruments yet. Create a new one or open one from disk.</p>
      )}
    </div>
  );
}

interface LibrarySectionViewProps {
  section: LibrarySection;
  loadedPath: string | undefined;
  onOpen: (path: string) => void;
}

function LibrarySectionView({ section, loadedPath, onOpen }: LibrarySectionViewProps) {
  return (
    <section className="library-section" aria-label={section.title}>
      <h2 className="group-title">{section.title}</h2>
      {section.hint && <p className="group-hint">{section.hint}</p>}
      <ul className={`library-${section.kind}`}>
        {section.entries.map((view) => (
          <li key={view.key}>
            <LibraryEntry view={view} active={view.entry.path === loadedPath} onOpen={() => onOpen(view.entry.path)} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function LibraryEntry({ view, active, onOpen }: { view: LibraryEntryView; active: boolean; onOpen: () => void }) {
  return (
    <button
      className={`library-entry ${active ? 'active' : ''}`}
      onClick={onOpen}
      type="button"
      disabled={!view.openable}
      aria-current={active ? 'true' : undefined}
      title={view.entry.path}
    >
      <span className="library-entry-text">
        <strong>{view.entry.name}</strong>
        <small>{view.detail}</small>
      </span>
      {(active || view.badge) && (
        <span className="library-entry-badges">
          {active && <span className="badge accent">Loaded</span>}
          {view.badge && <span className="badge warn">{view.badge}</span>}
        </span>
      )}
    </button>
  );
}
