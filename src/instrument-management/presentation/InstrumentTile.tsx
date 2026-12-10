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
 * One view, three states: the loaded instrument's details; otherwise the library to open one,
 * or the form to create one. Switching instruments always goes through "close".
 */
export function InstrumentTile() {
  const { session } = useInstrumentManagement();
  const current = useStore(session.current);
  const [creating, setCreating] = useState(false);

  useEffect(() => setCreating(false), [current]);

  return (
    <Tile id={instrumentTile.id} scope={current?.name ?? 'Global'}>
      <TileBody>
        {current && <LoadedInstrument key={current.location} instrument={current} />}
        {!current && creating && <NewInstrumentPanel onCancel={() => setCreating(false)} />}
        {!current && !creating && <InstrumentLibrary onNew={() => setCreating(true)} />}
      </TileBody>
    </Tile>
  );
}
