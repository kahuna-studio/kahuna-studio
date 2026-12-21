import { Tile, TileBody } from '../../../workbench';
import { useStore } from '../../../shared/presentation/useStore';
import { useInstrumentManagement } from '../shared/InstrumentManagementContext';
import { LoadedInstrument } from './loaded-instrument/LoadedInstrument';
import { instrumentDetailsTile } from './tileInfo';
import '../shared/InstrumentPanel.css';

/** The details of the loaded instrument, or its "save as" form. Unavailable while nothing is loaded. */
export function InstrumentDetailsTile() {
  const { session } = useInstrumentManagement();
  const loaded = useStore(session.current);

  return (
    <Tile id={instrumentDetailsTile.id} scope={loaded?.name ?? 'Instrument'} hidden={!loaded}>
      <TileBody>
        <div className="instrument-details">
          {loaded && <LoadedInstrument key={loaded.location} instrument={loaded} />}
        </div>
      </TileBody>
    </Tile>
  );
}
