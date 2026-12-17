import { useEffect, useState } from 'react';
import { Tile, TileBody } from '../../workbench';
import { useStore } from '../../shared/presentation/useStore';
import { useInstrumentManagement } from './InstrumentManagementContext';
import { InstrumentLibrary } from './InstrumentLibrary';
import { NewInstrumentPanel } from './NewInstrumentPanel';
import { LoadedInstrument } from './LoadedInstrument';
import { instrumentTile } from './tileInfo';
import './InstrumentTile.css';

/**
 * The library on the left, always. On the right: the form to create an instrument, otherwise the
 * loaded instrument, otherwise a hint. Switching instruments always goes through "close".
 */
export function InstrumentTile() {
  const { session } = useInstrumentManagement();
  const current = useStore(session.current);
  const [creating, setCreating] = useState(false);

  useEffect(() => setCreating(false), [current]);

  return (
    <Tile id={instrumentTile.id} scope={current?.name ?? 'Global'}>
      <TileBody>
        <div className="instrument-workspace">
          <InstrumentLibrary onNew={() => setCreating(true)} />
          <div className="instrument-detail">
            {/* Hidden, not unmounted, while creating: unsaved edits of the loaded instrument stay. */}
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
