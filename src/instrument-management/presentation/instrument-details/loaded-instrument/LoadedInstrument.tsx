import { useState } from 'react';
import { useWorkbench } from '../../../../workbench';
import type { Instrument } from '../../../domain/Instrument';
import { useDetailsForm } from './useDetailsForm';
import { DetailsPanel } from './DetailsPanel';
import { SaveAsPanel } from '../save-as/SaveAsPanel';

/**
 * The loaded instrument: its details, or the "save as" form. The details form lives here,
 * so unsaved edits survive a detour to "save as" and are carried into the copy.
 */
export function LoadedInstrument({ instrument }: { instrument: Instrument }) {
  const { notify } = useWorkbench();
  const details = useDetailsForm(instrument, notify.error);
  const [savingAs, setSavingAs] = useState(false);

  if (savingAs) {
    return (
      <SaveAsPanel
        source={{ ...instrument, ...pick(details.form.values) }}
        onCancel={() => setSavingAs(false)}
      />
    );
  }
  return <DetailsPanel instrument={instrument} details={details} onSaveAs={() => setSavingAs(true)} />;
}

/** The edited values "save as" carries into the copy; handle and location are the copy's own. */
function pick({ name, creator, version }: { name: string; creator: string; version: string }) {
  return { name, creator, version };
}
