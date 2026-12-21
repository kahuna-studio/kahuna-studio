import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import type { TilePlacement } from './tileGrid';
import type { Notice } from '../status-bar/useStatus';
import './TileWorld.css';

interface TileWorldProps {
  currentTile: TilePlacement;
  denial: Notice | null;
  children: ReactNode;
}

/** The stage: a grid of tiles, shifted so that the current tile fills the view. */
export function TileWorld({ currentTile, denial, children }: TileWorldProps) {
  const bumpRef = useDenyFeedback(denial);

  return (
    <main className="stage">
      <div className="bump" ref={bumpRef}>
        <div
          className="world"
          style={{ '--active-c': currentTile.col, '--active-r': currentTile.row } as CSSProperties}
        >
          {children}
        </div>
      </div>
    </main>
  );
}

/* Sets data-deny on the element for every new denial. The attribute is removed and the
   layout flushed first, so the CSS animation restarts even for the same direction twice.
   This avoids remounting the whole tile tree just to replay an animation. */
function useDenyFeedback(denial: Notice | null) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;

    delete element.dataset.deny;
    if (!denial?.feedback) return;

    void element.offsetWidth;
    element.dataset.deny = denial.feedback;
  }, [denial]);

  return ref;
}
