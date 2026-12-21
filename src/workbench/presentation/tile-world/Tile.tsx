import { useEffect, useRef, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import { KeyHint } from '../../../shared/presentation/KeyHint';
import { useWorkbench } from '../WorkbenchContext';
import { findTile } from './tileGrid';
import './Tile.css';

interface TileProps {
  id: string;
  /** First part of the label, e.g. "Global" or the instrument name. */
  scope: string;
  /** Hides the tile, e.g. instrument tiles while no instrument is loaded. */
  hidden?: boolean;
  children: ReactNode;
}

/** One view in the tile grid. Position and shortcut come from the workbench layout. */
export function Tile({ id, scope, hidden = false, children }: TileProps) {
  const { layout, activeTileId } = useWorkbench();
  const tile = findTile(layout, id);
  const active = activeTileId === id;
  const ref = useFocusWhenActive(active);

  return (
    <section
      className={`tile ${hidden ? 'unavailable' : ''}`}
      data-tile={id}
      style={{ '--c': tile.col, '--r': tile.row } as CSSProperties}
      tabIndex={-1}
      ref={ref}
      inert={!active}
      aria-label={tile.title}
      onKeyDown={blurOnEscape}
    >
      <div className="canvas-label">{`${scope} / ${tile.title}`.toUpperCase()}</div>
      <div className="tile-key"><KeyHint keys={`mod+${tile.shortcutKey}`} /></div>
      {children}
    </section>
  );
}

/** Scrollable content area below the tile label. */
export function TileBody({ children }: { children: ReactNode }) {
  return <div className="tile-body">{children}</div>;
}

/* Runs after commit, when `inert` has already been removed from the tile. */
function useFocusWhenActive(active: boolean) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    if (active) ref.current?.focus({ preventScroll: true });
  }, [active]);

  return ref;
}

function blurOnEscape(event: KeyboardEvent<HTMLElement>) {
  if (event.key === 'Escape') (document.activeElement as HTMLElement | null)?.blur();
}
