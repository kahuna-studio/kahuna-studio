import { useEffect, useRef, useState } from 'react';
import './UnsavedChangesDialog.css';

interface UnsavedChangesDialogProps {
  onCancel: () => void;
  onDiscard: () => void;
  onSave: () => Promise<void>;
}

/** Asks what to do with unsaved changes before the window is closed. Escape cancels. */
export function UnsavedChangesDialog({ onCancel, onDiscard, onSave }: UnsavedChangesDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const saveButton = useRef<HTMLButtonElement>(null);
  const [saving, setSaving] = useState(false);
  useModalKeyboard(saving ? undefined : onCancel);

  useEffect(() => {
    dialog.current?.showModal();
    // Only an open dialog can take the focus, which `autoFocus` would try too early.
    saveButton.current?.focus();
  }, []);

  const save = async () => {
    setSaving(true);
    try {
      await onSave();
    } finally {
      setSaving(false);
    }
  };

  return (
    <dialog
      ref={dialog}
      className="unsaved-changes"
      aria-labelledby="unsaved-changes-title"
      onCancel={(event) => event.preventDefault()}
    >
      <h2 id="unsaved-changes-title">Unsaved changes</h2>
      <p>Save them before exiting?</p>
      <footer>
        <button className="btn discard" type="button" disabled={saving} onClick={onDiscard}>Discard &amp; exit</button>
        <span className="spacer" />
        <button className="btn" type="button" disabled={saving} onClick={onCancel}>Cancel</button>
        <button ref={saveButton} className="btn primary" type="button" disabled={saving} onClick={() => void save()}>
          Save &amp; exit
        </button>
      </footer>
    </dialog>
  );
}

/*
 * Keeps keys from the shortcuts behind the dialog, which listen on the document. Buttons and Tab
 * still work, as their behaviour does not depend on propagation.
 */
function useModalKeyboard(onEscape: (() => void) | undefined) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      event.stopPropagation();
      if (event.key !== 'Escape') return;
      event.preventDefault();
      onEscape?.();
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onEscape]);
}
