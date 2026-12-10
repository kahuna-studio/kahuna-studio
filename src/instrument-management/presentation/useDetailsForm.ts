import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Instrument } from '../domain/Instrument';
import { useInstrumentManagement } from './InstrumentManagementContext';
import { changeDetail, detailsForm, isModified, submitDetails, type DetailField } from './DetailsForm';
import { SESSION_MESSAGES } from './messages';

/**
 * Editable details of the loaded instrument. Registers itself as unsaved work with the session,
 * so closing or switching asks before throwing edits away.
 */
export function useDetailsForm(instrument: Instrument, onFailure: (message: string) => void) {
  const { session } = useInstrumentManagement();
  const [form, setForm] = useState(() => detailsForm(instrument));
  const [saving, setSaving] = useState(false);

  // After saving, the instrument changes; the form then shows the saved values.
  useEffect(() => setForm(detailsForm(instrument)), [instrument]);

  const modified = instrument.access === 'editable' && isModified(form, instrument);
  useTrackUnsavedWork(modified);

  const save = async () => {
    if (!modified || saving) return;
    const parsed = submitDetails(form);
    if (!parsed.valid) {
      setForm(parsed.form);
      return;
    }

    setSaving(true);
    try {
      const result = await session.saveDetails(parsed.details);
      if (!result.ok) onFailure(SESSION_MESSAGES[result.error]);
    } catch (error) {
      onFailure((error as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return {
    form,
    modified,
    saving,
    setField: (field: DetailField, value: string) => setForm((current) => changeDetail(current, field, value)),
    revert: () => setForm(detailsForm(instrument)),
    save,
  };
}

export type DetailsFormState = ReturnType<typeof useDetailsForm>;

function useTrackUnsavedWork(modified: boolean) {
  const { session } = useInstrumentManagement();
  const modifiedRef = useRef(modified);

  useLayoutEffect(() => {
    modifiedRef.current = modified;
  });

  useEffect(() => session.trackUnsavedWork(() => modifiedRef.current), [session]);
}
