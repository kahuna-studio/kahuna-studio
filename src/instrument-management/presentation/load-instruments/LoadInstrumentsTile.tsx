import { useEffect, useState } from 'react';
import { Tile, TileBody, useWorkbench } from '../../../workbench';
import { useStore } from '../../../shared/presentation/useStore';
import { useInstrumentManagement } from '../shared/InstrumentManagementContext';
import { InstrumentLibrary } from './library/InstrumentLibrary';
import { NewInstrumentPanel } from './new-instrument/NewInstrumentPanel';
import { loadInstrumentsTile } from './tileInfo';
import { SESSION_MESSAGES } from '../shared/messages';
import '../shared/InstrumentPanel.css';

/**
 * Recent instruments and examples to open, or the form to create an instrument.
 * Opening or creating an instrument always goes through "close" of the loaded one.
 */
export function LoadInstrumentsTile() {
  const { session } = useInstrumentManagement();
  const loaded = useStore(session.current);
  const { notify } = useWorkbench();
  const [creating, setCreating] = useState(false);

  useEffect(() => setCreating(false), [loaded]);

  // Creating closes the loaded instrument, so it is refused while there is unsaved work.
  const startCreating = () => {
    if (session.allowsLeaving()) setCreating(true);
    else notify.error(SESSION_MESSAGES['unsaved-changes']);
  };

  return (
    <Tile id={loadInstrumentsTile.id} scope="Global">
      <TileBody>
        <div className="load-instruments">
          {creating
            ? <NewInstrumentPanel onCancel={() => setCreating(false)} />
            : <InstrumentLibrary onNew={startCreating} />}
        </div>
      </TileBody>
    </Tile>
  );
}
