import { useEffect, useState } from 'react';
import { Tile, TileBody, useWorkbench } from '../../workbench';
import { useStore } from '../../shared/presentation/useStore';
import { useInstrumentManagement } from './InstrumentManagementContext';
import { InstrumentLibrary } from './InstrumentLibrary';
import { NewInstrumentPanel } from './NewInstrumentPanel';
import { LoadedInstrument } from './LoadedInstrument';
import { instrumentTile } from './tileInfo';
import { SESSION_MESSAGES } from './messages';
import './InstrumentTile.css';

/**
 * The library on the left, always. On the right: the form to create an instrument, otherwise the
 * loaded instrument, otherwise a hint. Switching instruments always goes through "close".
 */
export function InstrumentTile() {
  const { session } = useInstrumentManagement();
  const current = useStore(session.current);
  const { notify } = useWorkbench();
  const [creating, setCreating] = useState(false);

  useEffect(() => setCreating(false), [current]);

  // Creating closes the loaded instrument, so it is refused while there is unsaved work.
  const startCreating = () => {
    if (session.allowsLeaving()) setCreating(true);
    else notify.error(SESSION_MESSAGES['unsaved-changes']);
  };

  return (
    <Tile id={instrumentTile.id} scope={current?.name ?? 'Global'}>
      <TileBody>
        <div className="instrument-workspace">
          <InstrumentLibrary onNew={startCreating} />
          <div className="instrument-detail">
            {/* Hidden, not unmounted, while creating: an open "save as" of the loaded instrument stays. */}
            {current && (
              <div hidden={creating}>
                <LoadedInstrument key={current.location} instrument={current} />
              </div>
            )}
            {creating && <NewInstrumentPanel onCancel={() => setCreating(false)} />}
          </div>
        </div>
      </TileBody>
    </Tile>
  );
}
