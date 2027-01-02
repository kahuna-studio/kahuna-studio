import { useEffect } from 'react';
import { isCommand } from '../../../shared/presentation/keyboard';
import { isMac } from '../../../shared/platform';

export interface PatchShortcutHandlers {
  onUndo: () => void;
  onRedo: () => void;
  onRevert: () => void;
  onDelete: () => void;
  onAdd: () => void;
}

/** The keys that change the patch. They work while `enabled`, i.e. while the patch is in front. */
export function usePatchShortcuts(enabled: boolean, handlers: PatchShortcutHandlers) {
  useEffect(() => {
    if (!enabled) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement) return;
      const handler = handlerFor(event, handlers);
      if (!handler) return;
      event.preventDefault();
      handler();
    };

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [enabled, handlers]);
}

function handlerFor(event: KeyboardEvent, handlers: PatchShortcutHandlers): (() => void) | null {
  if (isCommand(event, 'z')) return handlers.onUndo;
  if (isCommand(event, 'r', { shift: true })) return handlers.onRevert;
  if (isCommand(event, 'z', { shift: true }) || (!isMac() && isCommand(event, 'y'))) return handlers.onRedo;
  if (event.altKey || event.ctrlKey || event.metaKey) return null;
  if (event.key === 'Delete' || event.key === 'Backspace') return handlers.onDelete;
  return event.key === '/' ? handlers.onAdd : null;
}
