import { useEffect, useRef, type ReactNode } from 'react';
import './ModalDialog.css';

interface ModalDialogProps {
  title: string;
  /** Called on Escape; without it, the dialog stays. */
  onEscape?: () => void;
  children: ReactNode;
}

/**
 * A dialog in front of everything else, which keeps the keys to itself. The element marked with
 * `data-initial-focus` has the focus when it opens.
 */
export function ModalDialog({ title, onEscape, children }: ModalDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  useModalKeyboard(onEscape);

  useEffect(() => {
    dialog.current?.showModal();
    // Only an open dialog can take the focus, which `autoFocus` would try too early.
    dialog.current?.querySelector<HTMLElement>('[data-initial-focus]')?.focus();
  }, []);

  return (
    <dialog
      ref={dialog}
      className="modal-dialog"
      aria-label={title}
      onCancel={(event) => event.preventDefault()}
    >
      <h2>{title}</h2>
      {children}
    </dialog>
  );
}

/*
 * Keeps keys from the shortcuts behind the dialog, which listen on the document. Buttons, inputs and
 * Tab still work, as their behaviour does not depend on propagation.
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
