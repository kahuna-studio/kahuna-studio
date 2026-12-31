import { useEffect, useState } from 'react';
import { useWorkbench, type CloseGuard } from '../workbench';
import { loadInstrumentsTile, type InstrumentSession } from '../instrument-management';
import { patchTile, type PatchService } from '../patching';
import type { EventSubscriber } from '../shared/application/EventBus';
import { useDomainEvent } from '../shared/presentation/useDomainEvent';
import type { AppEvent } from './composition';
import { UnsavedChangesDialog } from './UnsavedChangesDialog';

interface WorkbenchPoliciesProps {
  events: EventSubscriber<AppEvent>;
  session: InstrumentSession;
  patching: PatchService;
  closeGuard: CloseGuard;
}

/**
 * How the workbench reacts to domain events: which view to show and what to report. Also gets the
 * loaded instrument ready to be left when the window is to be closed.
 * Lives in the app because it connects contexts that do not know each other.
 */
export function WorkbenchPolicies({ events, session, patching, closeGuard }: WorkbenchPoliciesProps) {
  const { show, notify } = useWorkbench();

  const [askingToClose, setAskingToClose] = useState(false);

  const exit = async (options: { discardChanges?: boolean } = {}) => {
    setAskingToClose(false);
    const confirmed = await session.confirmLeaving(options);
    if (confirmed.ok) await closeGuard.close().catch((error: unknown) => notify.error(String(error)));
  };

  useEffect(() => closeGuard.guard(() => {
    if (session.canLeaveAtOnce(!patching.hasUnsavedChanges())) return true;
    // Unsaved work is asked about here, a changed example by the session.
    void session.flush().then(async () => {
      if (session.hasUnsavedChanges()) setAskingToClose(true);
      else if ((await session.confirmLeaving()).ok) await closeGuard.close();
    }).catch((error: unknown) => notify.error(String(error)));
    return false;
  }), [closeGuard, session, patching, notify]);

  const saveAndExit = async () => {
    try {
      await session.saveUnsavedWork();
    } catch (error) {
      setAskingToClose(false);
      notify.error(error instanceof Error ? error.message : String(error));
      return;
    }
    await exit();
  };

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
  useDomainEvent(events, 'ExecutionFailed', ({ target }) => notify.error(`Could not run “${target.name}”`));
  useDomainEvent(events, 'PatchRejected', ({ target }) => notify.error(`The patch of “${target.name}” is not played`));
  useDomainEvent(events, 'PatchAccepted', ({ target }) => notify.info(`The patch of “${target.name}” is played again`));
  useDomainEvent(events, 'ExecutionStopped', ({ target }) => notify.info(`Stopped “${target.name}”`));

  useDomainEvent(events, 'ExportSucceeded', ({ instrument }) => notify.info(`Exported “${instrument.name}”`));
  useDomainEvent(events, 'ExportFailed', ({ instrument }) => notify.error(`Could not export “${instrument.name}”`));

  if (!askingToClose) return null;
  return (
    <UnsavedChangesDialog
      onCancel={() => setAskingToClose(false)}
      onDiscard={() => void exit({ discardChanges: true })}
      onSave={saveAndExit}
    />
  );
}
