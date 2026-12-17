import { useWorkbench } from '../../workbench';
import { useAsync } from '../../shared/presentation/useAsync';
import { useStore } from '../../shared/presentation/useStore';
import { useInstrumentManagement } from './InstrumentManagementContext';
import { type LibraryEntryView, toLibraryView } from './LibraryView';
import { SESSION_MESSAGES } from './messages';
import './InstrumentLibrary.css';

/** Recent instruments and examples to open, or a new instrument to start. Stays next to the loaded instrument. */
export function InstrumentLibrary({ onNew }: { onNew: () => void }) {
  const { session, queries, dialogs } = useInstrumentManagement();
  const { notify } = useWorkbench();
  const loaded = useStore(session.current);

  // Saving, moving and opening change the recent list, so it is read again for every loaded instrument.
  const recent = useAsync(() => queries.recent(), [loaded]);
  const examples = useAsync(() => queries.examples(), []);
  const sections = toLibraryView({ recent: recent ?? [], examples: examples ?? [] });

  const open = (path: string) => {
    session.open(path)
      .then((result) => !result.ok && notify.error(SESSION_MESSAGES[result.error]))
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
        <button className="btn" type="button" onClick={openFromDisk}>Open …</button>
        <button className="btn primary" type="button" onClick={onNew}>＋ New instrument</button>
      </header>

      <div className="library-sections">
        {sections.map((section) => (
          <section key={section.title} aria-label={section.title}>
            <p className="section-title">{section.title}</p>
            {section.entries.map((view) => (
              <LibraryEntry key={view.key} view={view} active={view.entry.path === loaded?.location} onOpen={() => open(view.entry.path)} />
            ))}
          </section>
        ))}
      </div>
    </div>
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
    >
      <span className="library-entry-text">
        <strong>{view.entry.name}</strong>
        <small title={view.entry.path}>{view.detail}</small>
      </span>
      {view.badge && <span className={`badge ${view.openable ? '' : 'warn'}`}>{view.badge}</span>}
    </button>
  );
}
