import { useState } from 'react';
import { ModalDialog } from '../shared/presentation/ModalDialog';

interface UnsavedChangesDialogProps {
  onCancel: () => void;
  onDiscard: () => void;
  onSave: () => Promise<void>;
}

/** Asks what to do with unsaved changes before the window is closed. Escape cancels. */
export function UnsavedChangesDialog({ onCancel, onDiscard, onSave }: UnsavedChangesDialogProps) {
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      await onSave();
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalDialog title="Unsaved changes" onEscape={saving ? undefined : onCancel}>
      <p>Save them before exiting?</p>
      <footer>
        <button className="btn discard" type="button" disabled={saving} onClick={onDiscard}>Discard &amp; exit</button>
        <span className="spacer" />
        <button className="btn" type="button" disabled={saving} onClick={onCancel}>Cancel</button>
        <button className="btn primary" type="button" data-initial-focus disabled={saving} onClick={() => void save()}>
          Save &amp; exit
        </button>
      </footer>
    </ModalDialog>
  );
}
