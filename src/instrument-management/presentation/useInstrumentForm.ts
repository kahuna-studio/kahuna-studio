import { useState, type FormEvent } from 'react';
import type { Result } from '../../shared/domain/Result';
import type { NewInstrumentProps } from '../domain/Instrument';
import type { SessionError } from '../application/InstrumentSession';
import { useInstrumentManagement } from './InstrumentManagementContext';
import {
  changeField,
  leaveField,
  targetPath,
  submitForm,
  withSessionError,
  type FormField,
  type NewInstrumentForm,
} from './NewInstrumentForm';
import { SESSION_MESSAGES } from './messages';

/**
 * React state around the NewInstrumentForm model, shared by "new instrument" and "save as".
 * Session errors that concern a field are shown there; others go to `onFailure`.
 */
export function useInstrumentForm(
  createInitial: () => NewInstrumentForm,
  onSubmit: (props: NewInstrumentProps) => Promise<Result<unknown, SessionError>>,
  onFailure: (message: string) => void,
) {
  const { dialogs } = useInstrumentManagement();
  const [form, setForm] = useState(createInitial);
  const [submitting, setSubmitting] = useState(false);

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
    else onFailure(SESSION_MESSAGES[error]);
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
