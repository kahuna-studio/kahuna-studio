import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Instrument } from '../../../domain/Instrument';
import { useNavigationLock } from '../../../../workbench';
import { useInstrumentManagement } from '../../shared/InstrumentManagementContext';
import type { DirectoryChangeAction } from '../../../domain/Instrument';
import {
  asksForActionOnDirectoryChange,
  changeDetail,
  chooseActionOnDirectoryChange,
  detailsForm,
  isModified,
  leaveDetail,
  savedLocation,
  submitDetails,
} from './DetailsForm';
import type { FormField } from '../../shared/instrument-form/NewInstrumentForm';
import { LEAVING_REFUSED_MESSAGES, SESSION_MESSAGES } from '../../shared/messages';
import { instrumentDetailsTile } from '../tileInfo';

/**
 * Editable details of the loaded instrument. Registers itself as unsaved work with the session,
 * so closing or switching asks before throwing edits away, and keeps the user on the details tile.
 */
export function useDetailsForm(instrument: Instrument, onFailure: (message: string) => void) {
  const { session, dialogs } = useInstrumentManagement();
  const [form, setForm] = useState(() => detailsForm(instrument));
  const [saving, setSaving] = useState(false);

  // After saving, the instrument changes; the form then shows the saved values.
  useEffect(() => setForm(detailsForm(instrument)), [instrument]);

  const modified = instrument.access === 'editable' && isModified(form, instrument);
  useNavigationLock(instrumentDetailsTile.id, modified, LEAVING_REFUSED_MESSAGES.details);

  /* Rejects with the reason if the changes cannot be saved. */
  const store = async () => {
    if (!modified) return;
    if (saving) throw new Error(STILL_SAVING_MESSAGE);
    const parsed = submitDetails(form);
    if (!parsed.valid) {
      setForm(parsed.form);
      throw new Error(INVALID_DETAILS_MESSAGE);
    }

    setSaving(true);
    try {
      const result = await session.saveDetails(parsed.changes);
      if (!result.ok) throw new Error(SESSION_MESSAGES[result.error]);
    } finally {
      setSaving(false);
    }
  };
  useTrackUnsavedWork(modified, store);

  const save = async () => {
    if (saving) return;
    try {
      await store();
    } catch (error) {
      // An invalid form shows its problems at the fields.
      const reason = (error as Error).message;
      if (reason !== INVALID_DETAILS_MESSAGE) onFailure(reason);
    }
  };

  const setField = (field: FormField, value: string) => setForm((current) => changeDetail(current, field, value));

  const leaveField = (field: FormField) => setForm((current) => leaveDetail(current, field));

  const chooseDirectory = () => {
    dialogs.chooseParentDirectory(form.values.parentDirectory)
      .then((directory) => directory && setField('parentDirectory', directory))
      .catch((error: Error) => onFailure(error.message));
  };

  return {
    form,
    modified,
    saving,
    /** Where the instrument directory will be after saving; null while the fields cannot tell. */
    target: savedLocation(form, instrument),
    /** The user has to decide whether the directory follows a new handle. */
    asksForActionOnDirectoryChange: asksForActionOnDirectoryChange(form, instrument),
    setField,
    leaveField,
    setActionOnDirectoryChange: (actionOnDirectoryChange: DirectoryChangeAction) => setForm((current) => chooseActionOnDirectoryChange(current, actionOnDirectoryChange)),
    chooseDirectory,
    revert: () => setForm(detailsForm(instrument)),
    save,
  };
}

export type DetailsFormState = ReturnType<typeof useDetailsForm>;

function useTrackUnsavedWork(modified: boolean, save: () => Promise<void>) {
  const { session } = useInstrumentManagement();
  const latest = useRef({ modified, save });

  useLayoutEffect(() => {
    latest.current = { modified, save };
  });

  useEffect(() => session.trackUnsavedWork({
    isUnsaved: () => latest.current.modified,
    save: () => latest.current.save(),
  }), [session]);
}

const INVALID_DETAILS_MESSAGE = 'The instrument details are invalid. Correct them before saving.';
const STILL_SAVING_MESSAGE = 'The instrument details are still being saved. Try again in a moment.';
