import { useEffect } from 'react';
import { useWorkbench, type CloseGuard } from '../workbench';
import { loadInstrumentsTile, type InstrumentSession } from '../instrument-management';
import { patchTile } from '../patching';
import type { EventSubscriber } from '../shared/application/EventBus';
import { useDomainEvent } from '../shared/presentation/useDomainEvent';
import type { AppEvent } from './composition';

interface WorkbenchPoliciesProps {
  events: EventSubscriber<AppEvent>;
  session: InstrumentSession;
  closeGuard: CloseGuard;
  hasUnsavedPatch: () => boolean;
}

const UNSAVED_ON_CLOSE_MESSAGE =
  'There are unsaved changes. Save them, or close the instrument in its details, before closing the window.';

/**
 * How the workbench reacts to domain events: which view to show and what to report.
 * Lives in the app because it connects contexts that do not know each other.
 */
export function WorkbenchPolicies({ events, session, closeGuard, hasUnsavedPatch }: WorkbenchPoliciesProps) {
  const { show, notify } = useWorkbench();

  useEffect(() => closeGuard.guard(() => {
    const allowed = session.allowsLeaving();
    if (!allowed) notify.error(UNSAVED_ON_CLOSE_MESSAGE);
    return allowed;
  }), [closeGuard, session, notify]);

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

  useDomainEvent(events, 'ExecutionStarted', ({ target }) => {
    notify.info(hasUnsavedPatch()
      ? `Running the saved patch of “${target.name}”: unsaved changes are not played`
      : `Running “${target.name}”`);
  });
  useDomainEvent(events, 'ExecutionFailed', ({ target }) => notify.error(`Could not run “${target.name}”`));
  useDomainEvent(events, 'PatchRejected', ({ target }) => notify.error(`The patch of “${target.name}” is not played`));
  useDomainEvent(events, 'ExecutionStopped', ({ target }) => notify.info(`Stopped “${target.name}”`));

  return null;
}
