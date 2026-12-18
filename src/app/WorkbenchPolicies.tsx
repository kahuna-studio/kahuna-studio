import { useWorkbench } from '../workbench';
import { loadInstrumentsTile } from '../instrument-management';
import { patchTile } from '../patching';
import type { EventSubscriber } from '../shared/application/EventBus';
import { useDomainEvent } from '../shared/presentation/useDomainEvent';
import type { AppEvent } from './composition';

/**
 * How the workbench reacts to domain events: which view to show and what to report.
 * Lives in the app because it connects contexts that do not know each other.
 */
export function WorkbenchPolicies({ events }: { events: EventSubscriber<AppEvent> }) {
  const { show, notify } = useWorkbench();

  useDomainEvent(events, 'InstrumentOpened', () => {
    notify.clear();
    show(patchTile.id);
  });

  useDomainEvent(events, 'InstrumentClosed', () => {
    notify.clear();
    show(loadInstrumentsTile.id);
  });

  useDomainEvent(events, 'InstrumentUpdated', ({ instrument }) => notify.info(`Saved “${instrument.name}”`));
  useDomainEvent(events, 'InstrumentSavedAs', ({ instrument }) => {
    notify.info(`Saved as “${instrument.name}” in ${instrument.location}`);
  });

  useDomainEvent(events, 'ExecutionStarted', ({ target }) => notify.info(`Running “${target.name}”`));
  useDomainEvent(events, 'ExecutionStopped', ({ target }) => notify.info(`Stopped “${target.name}”`));

  return null;
}
