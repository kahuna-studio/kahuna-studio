import { useState, type FormEvent } from 'react';
import type { Result } from '../../../../shared/domain/Result';
import type { NewInstrumentProps } from '../../../domain/Instrument';
import type { SessionError } from '../../../application/InstrumentSession';
import { useNavigationLock } from '../../../../workbench';
import { useInstrumentManagement } from '../InstrumentManagementContext';
import {
  changeField,
  isEdited,
  leaveField,
  targetPath,
  submitForm,
  withSessionError,
  type FormField,
  type NewInstrumentForm,
} from './NewInstrumentForm';
import { SESSION_MESSAGES } from '../messages';

/**
 * React state around the NewInstrumentForm model, shared by "new instrument" and "save as".
 * Session errors that concern a field are shown there; others go to `onFailure`.
 * Once a value was edited, the user cannot leave the tile `tile.id` (`tile.leavingRefusedMessage`
 * tells why) until the form is submitted, cancelled or edited back. A form outside of the tiles, e.g.
 * in a dialog, has no `tile`.
 */
export function useInstrumentForm(
  tile: { id: string; leavingRefusedMessage: string } | null,
  createInitial: () => NewInstrumentForm,
  onSubmit: (props: NewInstrumentProps) => Promise<Result<unknown, SessionError>>,
  onFailure: (message: string) => void,
) {
  const { dialogs } = useInstrumentManagement();
  const [initial] = useState(createInitial);
  const [form, setForm] = useState(initial);
  const [submitting, setSubmitting] = useState(false);

  useNavigationLock(tile?.id ?? '', tile !== null && isEdited(form, initial), tile?.leavingRefusedMessage ?? '');

  const setField = (field: FormField, value: string) => setForm((current) => changeField(current, field, value));

  const leave = (field: FormField) => setForm((current) => leaveField(current, field));

  const chooseDirectory = () => {
    dialogs.chooseParentDirectory(form.values.parentDirectory)
      .then((directory) => directory && setField('parentDirectory', directory))
      .catch((error: Error) => onFailure(error.message));
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;

    const parsed = submitForm(form);
    if (!parsed.valid) {
      setForm(parsed.form);
      return;
    }

    setSubmitting(true);
    try {
      const result = await onSubmit(parsed.props);
      if (!result.ok) showSessionError(result.error);
    } catch (error) {
      onFailure((error as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const showSessionError = (error: SessionError) => {
    const withError = withSessionError(form, error);
    if (withError) setForm(withError);
    // Staying was the user's decision, nothing to report.
    else if (error !== 'cancelled') onFailure(SESSION_MESSAGES[error]);
  };

  return {
    form,
    submitting,
    target: targetPath(form),
    setField,
    leaveField: leave,
    chooseDirectory,
    submit,
  };
}

export type InstrumentFormState = ReturnType<typeof useInstrumentForm>;
