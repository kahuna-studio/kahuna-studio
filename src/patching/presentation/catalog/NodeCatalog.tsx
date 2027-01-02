import { useEffect, useState, type KeyboardEvent } from 'react';
import type { Catalog } from '../../domain/Catalog';
import type { NodeTemplate } from '../../domain/NodeTemplate';
import { toCatalogView } from './CatalogView';
import './NodeCatalog.css';

interface NodeCatalogProps {
  catalog: Catalog;
  onPick: (template: NodeTemplate) => void;
  onClose: () => void;
  /** Narrows what is listed, e.g. to what a cable can be connected to. */
  offers?: (template: NodeTemplate) => boolean;
}

/** Everything that can be added to the patch, over the whole canvas. Typing narrows the list. */
export function NodeCatalog({ catalog, onPick, onClose, offers }: NodeCatalogProps) {
  const [filter, setFilter] = useState('');
  const [highlighted, setHighlighted] = useState(0);
  const groups = toCatalogView(catalog, filter, offers);
  const entries = groups.flatMap((group) => group.entries);
  useEscape(onClose);

  const onKeyDown = (event: KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step) {
      event.preventDefault();
      setHighlighted((current) => (current + step + entries.length) % Math.max(1, entries.length));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (entries[highlighted]) onPick(entries[highlighted].template);
    }
  };

  return (
    <div className="catalog" role="dialog" aria-label="Add to the patch" onKeyDown={onKeyDown}>
      <header>
        <input
          autoFocus
          type="text"
          aria-label="Filter"
          placeholder="Type to filter"
          value={filter}
          onChange={(event) => {
            setFilter(event.target.value);
            setHighlighted(0);
          }}
        />
        <button className="btn" type="button" onClick={onClose}>Close</button>
      </header>

      <div className="catalog-groups">
        {groups.map((group) => (
          <section key={group.title} aria-label={group.title}>
            <p className="section-title">{group.title}</p>
            <ul>
              {group.entries.map((entry) => (
                <li key={entry.key}>
                  <button
                    type="button"
                    className={entry === entries[highlighted] ? 'active' : ''}
                    ref={entry === entries[highlighted] ? scrollIntoView : undefined}
                    onClick={() => onPick(entry.template)}
                  >
                    <strong>{entry.name}</strong>
                    <small>{entry.detail}</small>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {entries.length === 0 && (
          <p className="catalog-empty">{filter ? `Nothing matches “${filter}”.` : 'Nothing fits this port.'}</p>
        )}
      </div>
    </div>
  );
}

/* Escape closes the catalog wherever the focus is: a click on its background or, in some webviews,
   on one of its buttons leaves it outside. Caught first, so that nothing else reacts to the key. */
function useEscape(onEscape: () => void) {
  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      onEscape();
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onEscape]);
}

function scrollIntoView(element: HTMLElement | null) {
  element?.scrollIntoView({ block: 'nearest' });
}
